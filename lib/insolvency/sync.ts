import "server-only";
import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getAppUrl } from "@/lib/config/app-url";
import { getOperationsConfig } from "@/lib/env";
import { sendResendEmail, waitForResendSlot } from "@/lib/email/resend";
import { createAdminClient } from "@/lib/supabase/admin";
import { loadGeveild, type Feed } from "./geveild";
import { listingRows, selectListings } from "./listings";
import { attachVehicleLots } from "./lot-links";
import { amsterdamDay, promising, trackerPath, type Dossier, type SyncState, type VehicleLot } from "./model";
import { createProvider, type SourceCase } from "./provider";
import { scanKey, sourceChanges, startDay } from "./signals";

export function trackerConfig() {
  const key = process.env.INSOLVENCY_API_KEY?.trim();
  const vehiclesOnly = process.env.INSOLVENCY_VEHICLE_ALERTS_ENABLED === "true";
  return {
    geveild: process.env.VERCEL_ENV === "production",
    enabled: !!key && process.env.INSOLVENCY_IMPORT_ENABLED === "true" && process.env.VERCEL_ENV !== "preview",
    full: process.env.INSOLVENCY_FULL_REPORTS === "true",
    vehiclesOnly,
    mail: (vehiclesOnly || process.env.INSOLVENCY_DIGEST_ENABLED === "true") && process.env.OUTBOX_DELIVERY_ENABLED === "true"
      && process.env.VERCEL_ENV === "production",
  };
}

function check<T>(response: { data: T; error: unknown }) {
  if (response.error) throw new Error("storage_error");
  return response.data;
}

async function save(db: SupabaseClient, item: SourceCase, old: Dossier | undefined, report: string | null, now: string) {
  const changes = sourceChanges(item, old, report, now);
  if (!changes) return;
  let curator = old?.curator_id ?? null;
  if (!item.terminated && item.curator && !old?.curator_manual) {
    // When the source has no stable identifier, do not merge namesakes.
    const source_id = item.curator.slug ?? createHash("sha256").update(item.id + ":" + item.curator.name).digest("hex");
    const result = await db.from("insolvency_curators")
      .upsert({ source_id, name: item.curator.name }, { onConflict: "source_id" }).select("id").single();
    curator = check(result)?.id;
    if (!curator) throw new Error("storage_error");
  }
  if (old) {
    // Never write user fields or race a concurrent change from the portal.
    const updated = check(await db.from("insolvency_cases").update({ ...changes, curator_id: curator })
      .eq("id", old.id).eq("revision", old.revision).select("id").maybeSingle());
    if (!updated) throw new Error("revision_conflict");
  } else {
    check(await db.from("insolvency_cases").insert({ ...changes, curator_id: curator }));
  }
}

async function ingest(db: SupabaseClient, state: SyncState, now: Date, full: boolean) {
  const provider = createProvider(process.env.INSOLVENCY_API_KEY!.trim());
  const since = startDay(now, state.last_success, state.pending_since);
  const items = await provider.recent(since, amsterdamDay(now));
  const known = new Map<string, Dossier>();
  const scanned = new Set<string>();
  for (let i = 0; i < items.length; i += 50) {
    const group = items.slice(i, i + 50);
    const cases = check(await db.from("insolvency_cases").select("*").in("case_number", group.map(x => x.number)));
    for (const row of cases ?? []) known.set(row.case_number, row as Dossier);
    const keys = check(await db.from("insolvency_scans").select("key").in("key", group.map(x => scanKey(x, full))));
    for (const row of keys ?? []) scanned.add(row.key);
  }

  // Check new declarations and closures first, then process the report backlog,
  // oldest first. Never charge for the same report twice during the overlap.
  const queue: SourceCase[] = [];
  for (const item of items) {
    const old = known.get(item.number);
    if (!item.terminated && item.lastReport && item.lastReport >= since && !scanned.has(scanKey(item, full))) {
      queue.push(item);
    } else {
      await save(db, item, old, null, now.toISOString());
    }
  }
  queue.sort((a, b) => a.lastReport!.localeCompare(b.lastReport!));
  let processed = 0;
  for (let i = 0; i < Math.min(500, queue.length) && Date.now() - now.getTime() < 220_000; i += 4) {
    const group = queue.slice(i, i + 4);
    const started = Date.now();
    const results = await Promise.allSettled(group.map(async item => {
      const report = await provider.report(item, full);
      await save(db, item, known.get(item.number), report, now.toISOString());
      return report === null ? null : { key: scanKey(item, full) };
    }));
    const done = results.flatMap(result => result.status === "fulfilled" && result.value ? [result.value] : []);
    if (done.length) check(await db.from("insolvency_scans").insert(done));
    for (const { key } of done) scanned.add(key);
    processed += group.length;
    const failure = results.find(r => r.status === "rejected");
    if (failure?.status === "rejected") throw failure.reason;
    // At most eight report requests per batch, including document lookups.
    await new Promise(resolve => setTimeout(resolve, Math.max(0, 500 - (Date.now() - started))));
  }
  // A backlog must not delay the first branch-based alert for a newly declared company.
  for (const item of queue.slice(processed)) {
    if (!known.has(item.number)) await save(db, item, undefined, null, now.toISOString());
  }
  const pending = queue.filter(item => !scanned.has(scanKey(item, full)));
  return { checked: items.length, pending_reports: pending.length, pending_since: pending[0]?.lastReport ?? null };
}

async function newAuctions(db: SupabaseClient, feed: Feed, today: string, vehiclesOnly: boolean) {
  const lots: VehicleLot[] = [];
  for (let offset = 0; ; offset += 500) {
    const batch = check(await db.from("insolvency_vehicle_lots").select("*").eq("hidden", false)
      .gte("auction_date", today).order("id").range(offset, offset + 499)) as VehicleLot[] | null;
    if (!batch) throw new Error("storage_error");
    lots.push(...batch);
    if (batch.length < 500) break;
  }
  const rows = listingRows(attachVehicleLots(feed, lots, today).items, today);
  const matches = vehiclesOnly ? selectListings(rows, "vehicles") : rows.filter(row => row.status === "running" && row.priority);
  const keys = matches
    .map(({ item }) => createHash("sha256").update(JSON.stringify(["geveild", item.url, item.date])).digest("hex"))
    .sort();
  const seen = new Set<string>();
  for (let i = 0; i < keys.length; i += 50) {
    const records = check(await db.from("insolvency_scans").select("key").in("key", keys.slice(i, i + 50)));
    for (const row of records ?? []) seen.add(row.key);
  }
  return keys.filter(key => !seen.has(key));
}

async function digest(db: SupabaseClient, now: Date, feed: Feed | null, includeCases: boolean, vehiclesOnly: boolean) {
  const config = getOperationsConfig();
  const recipient = "info@thijskooptuwauto.nl";
  if (!config.deliveryStartedAt) throw new Error("recipient_unavailable");
  if (now.getTime() < Date.parse(config.deliveryStartedAt)) return;
  const auctions = feed ? await newAuctions(db, feed, amsterdamDay(now), vehiclesOnly) : [];
  if (!auctions.length && !includeCases) return;
  const enabled = check(await db.from("application_alert_recipients").select("enabled")
    .eq("email", recipient).eq("enabled", true).maybeSingle());
  if (!enabled) throw new Error("recipient_unavailable");
  const rows = includeCases ? check(await db.from("insolvency_cases").select("*").not("source_id", "is", null)
    .is("terminated_on", null).is("mailed_at", null).gt("score", 10).in("stage", ["new", "review", "contacted", "bid"])
    .in("ownership", ["unknown", "owned", "mixed"]).neq("sale_hint", "sold")
    .gte("signal_at", config.deliveryStartedAt).order("signal_at").order("id").limit(500)) as Dossier[] | null : [];
  const leads = (rows ?? []).filter(promising);
  if (!leads.length && !auctions.length) return;
  const vehicles = leads.filter(row => row.vehicles.length).length;
  const sale = leads.filter(row => row.sale_hint === "open").length;
  const subject = vehiclesOnly
    ? (auctions.length === 1 ? "1 nieuwe voertuigveiling" : auctions.length + " nieuwe voertuigveilingen") + " · Thijskooptuwauto"
    : "Faillissementen · nieuw in beheer";
  const auctionText = vehiclesOnly
    ? "Bekijk de nieuwe voertuigveilingen, waaronder gemengde veilingen met een gevonden voertuigkavel. Controleer bij het veilinghuis welke kavels nog beschikbaar zijn en wanneer het bieden sluit."
    : "Nieuwe lopende veilingen met mogelijke voertuigen bij Geveild.com (" + auctions.length + ").";
  const text = [
    subject,
    ...(auctions.length ? [
      auctionText,
      "Bron Geveild.com · https://geveild.com/faillissementen/",
    ] : []),
    ...(leads.length ? [
      "Nieuwe of gewijzigde dossiers bij Faillissement.app (" + leads.length + "). " +
      "Vermelding van voertuigen in " + vehicles + " dossiers. Mogelijke verkoop in " + sale + " dossiers.",
    ] : []),
    "Controleer de kavels, verkoopvoorwaarden en eigendom voordat je biedt.",
    getAppUrl() + trackerPath + (vehiclesOnly ? "?filter=voertuigen" : ""),
  ].join("\n\n");
  const identity = createHash("sha256").update(JSON.stringify([auctions, leads.map(x => [x.id, x.signal_at])])).digest("hex");
  await waitForResendSlot();
  await sendResendEmail(config.resendApiKey, "insolvency-" + identity, {
    from: config.resendFromEmail, to: [recipient], subject, text,
  });
  if (auctions.length) check(await db.from("insolvency_scans").insert(auctions.map(key => ({ key }))));
  for (let i = 0; i < leads.length; i += 50) {
    check(await db.from("insolvency_cases").update({ mailed_at: now.toISOString() })
      .in("id", leads.slice(i, i + 50).map(x => x.id)).lte("signal_at", now.toISOString()));
  }
  return true;
}

export async function runTracker() {
  const config = trackerConfig();
  if (process.env.VERCEL_ENV === "preview") return { disabled: true };
  const db = createAdminClient();
  const now = new Date();
  const timestamp = now.toISOString();
  const until = new Date(now.getTime() + 330_000).toISOString();
  const state = check(await db.from("insolvency_sync").update({ locked_until: until, last_attempt: timestamp })
    .eq("id", 1).lt("locked_until", timestamp).select("*").maybeSingle()) as SyncState | null;
  if (!state) return { busy: true };
  let mailed = false;
  const result: Partial<SyncState> = { error_code: null, notify_error: false };
  try {
    check(await db.rpc("prune_insolvency_data"));
    check(await db.from("insolvency_vehicle_lots").delete().lt("auction_date", amsterdamDay(new Date(now.getTime() - 35 * 86400000))));
    if (config.geveild) {
      const cutoff = now.getTime() - 48 * 3600_000;
      try {
        const feed = await loadGeveild();
        if (Date.parse(feed.updated) <= cutoff) throw new Error("provider_stale");
        result.geveild_feed = feed;
        result.geveild_checked_at = timestamp;
        result.geveild_failed = false;
      } catch {
        result.geveild_failed = true;
        // Never extend a previous snapshot's lifetime or mail it again on failure.
        if (!state.geveild_checked_at || Date.parse(state.geveild_checked_at) <= cutoff
          || !state.geveild_feed || Date.parse(state.geveild_feed.updated) <= cutoff) {
          result.geveild_feed = null;
        }
      }
    }
    if (config.enabled) {
      try {
        const stats = await ingest(db, state, now, config.full);
        Object.assign(result, stats, { last_success: timestamp });
      } catch (e) {
        result.error_code = e instanceof Error && /^provider_[a-z0-9_]{1,60}$/.test(e.message) ? e.message : "sync_failed";
      }
    }
    const includeCases = !config.vehiclesOnly && !!result.last_success;
    if (config.mail && (result.geveild_feed || includeCases)) {
      try { mailed = !!(await digest(db, now, result.geveild_feed ?? null, includeCases, config.vehiclesOnly)); }
      catch { result.notify_error = true; }
    }
  } catch {
    result.error_code = "sync_failed";
  } finally {
    check(await db.from("insolvency_sync").update({ ...result, locked_until: timestamp })
      .eq("id", 1).eq("locked_until", until).select("id").single());
  }
  if (result.error_code || result.geveild_failed || result.notify_error) throw new Error("tracker_failed");
  return {
    disabled: !config.enabled && !config.geveild, geveild: result.geveild_feed?.items.length,
    mail: !config.mail ? "disabled" : mailed ? "sent" : "idle",
    checked: result.checked, pending: result.pending_reports,
  };
}
