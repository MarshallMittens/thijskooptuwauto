"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdminRole } from "@/lib/auth/dal";
import { parseEuroAmountToCents } from "@/lib/bids/amount";
import { analyse } from "@/lib/insolvency/analyse";
import { loadGeveild } from "@/lib/insolvency/geveild";
import { listingStatus } from "@/lib/insolvency/listings";
import { parseVehicleLot } from "@/lib/insolvency/lot-links";
import { amsterdamDay, secureLink, trackerPath } from "@/lib/insolvency/model";
import { fields } from "@/lib/insolvency/signals";
import { createClient } from "@/lib/supabase/server";
import { previewOnly } from "./preview";

const uuid = z.string().uuid();
const optional = (value: z.ZodString) => z.union([z.literal(""), value]).transform(s => s || null);
const link = optional(z.string().max(2048)).refine(v => !v || !!secureLink(v), "Gebruik een geldige https-link.");
const caseNumber = z.string().transform(s => s.toUpperCase().replace(/\s/g, "")).pipe(z.string().regex(/^F[./-]?\d[A-Z0-9./-]{1,61}$/));
const declaration = z.string().date().refine(day => day <= amsterdamDay(new Date()));
const listingUrl = z.string().max(2048).startsWith("https://geveild.com/faillissement/");
const curator_id = optional(uuid);
const contact = {
  office: optional(z.string().max(250)),
  email: optional(z.string().email().max(254)),
  phone: optional(z.string().max(50).regex(/^[0-9+(). -]+$/)),
};
const command = z.discriminatedUnion("task", [
  z.object({ task: z.literal("follow"), source_url: listingUrl }),
  z.object({
    task: z.literal("lot"), source_url: listingUrl, auction_date: z.string().date(),
    lot_url: z.string().min(1).max(2048), verified: z.literal("yes"),
  }),
  z.object({ task: z.literal("hideLot"), id: uuid }),
  z.object({ task: z.literal("curator"), name: z.string().min(1).max(250), ...contact }),
  z.object({ task: z.literal("relationship"), id: uuid, relationship: z.enum(["new", "asked", "listed", "declined"]), ...contact }),
  z.object({
    task: z.literal("new"), company: z.string().min(1).max(250), city: optional(z.string().max(150)),
    case_number: caseNumber, declared_on: declaration,
    sbi: optional(z.string().regex(/^[0-9.]{3,8}$/)), report: z.string().max(80000),
    source_url: link, curator_id, entity: z.literal("yes"),
  }),
  z.object({
    task: z.literal("review"), id: uuid, revision: z.coerce.number().int().positive(),
    case_number: z.union([z.literal(""), caseNumber]).optional(),
    declared_on: z.union([z.literal(""), declaration]).optional(),
    stage: z.enum(["new", "review", "contacted", "bid", "won", "closed"]),
    ownership: z.enum(["unknown", "owned", "lease", "mixed", "none"]),
    evidence: optional(z.string().max(2000)), sale_url: link, follow_up: optional(z.string().date()), curator_id,
  }),
  z.object({
    task: z.literal("event"), id: uuid, request_id: uuid,
    kind: z.enum(["note", "call", "email", "bid"]), note: z.string().min(1).max(2000),
    amount: z.string().max(15).optional(),
  }),
]);

export async function saveTracker(form: FormData) {
  await requireAdminRole();
  if (previewOnly()) return { error: "De voorbeeldweergave is alleen-lezen." };
  const values = Object.fromEntries(Array.from(form, ([key, value]) => [key, typeof value === "string" ? value.trim() : null]));
  const parsed = command.safeParse(values);
  if (!parsed.success) return { error: "Controleer de verplichte velden, de datums, het zaaknummer en eventuele links." };
  const entry = parsed.data;
  const db = await createClient();
  const failed = { error: "Opslaan is niet gelukt. Controleer de invoer en probeer opnieuw." };
  try {
    switch (entry.task) {
      case "lot": {
        const lot = parseVehicleLot(entry.lot_url);
        if (!lot) return { error: "Gebruik de directe link naar een herkenbare voertuigkavel op Geveild.com of Troostwijk." };
        const feed = await loadGeveild().catch(() => null);
        if (!feed) return { error: "Geveild.com kon niet worden gecontroleerd. Probeer het later opnieuw." };
        const listing = feed.items.find(item => item.url === entry.source_url && item.date === entry.auction_date);
        if (!listing || listingStatus(listing, amsterdamDay(new Date())) !== "running") {
          return { error: "Deze veiling is gewijzigd of afgelopen. Vernieuw het overzicht." };
        }
        const linked = { source_url: listing.url, auction_date: listing.date, lot_url: lot.url };
        const { error } = await db.from("insolvency_vehicle_lots").insert(linked);
        if (error?.code === "23505") {
          // A verified resubmission can restore a hidden lot, never move it to another auction.
          const restored = await db.from("insolvency_vehicle_lots").update({ hidden: false })
            .eq("source_url", linked.source_url).eq("auction_date", linked.auction_date).eq("lot_url", linked.lot_url)
            .select("id").maybeSingle();
          if (restored.error) return failed;
          if (!restored.data) return { error: "Deze kavel is al aan een andere veiling gekoppeld." };
        } else if (error) return failed;
        break;
      }
      case "hideLot": {
        const { error } = await db.from("insolvency_vehicle_lots").update({ hidden: true }).eq("id", entry.id).select("id").single();
        if (error) return failed;
        break;
      }
      case "follow": {
        // The form sends only a lookup key. The URL is never fetched directly.
        const feed = await loadGeveild().catch(() => null);
        if (!feed) return { error: "Geveild.com kon niet worden gecontroleerd. Probeer het later opnieuw." };
        const listing = feed.items.find(item => item.url === entry.source_url);
        const today = amsterdamDay(new Date());
        if (!listing || listingStatus(listing, today) === "ended" || (listing.status === "uitgesproken" && listing.date > today)) {
          return { error: "Deze melding is niet meer beschikbaar. Vernieuw het overzicht." };
        }
        const findCase = () => db.from("insolvency_cases").select("id").eq("source_url", listing.url).maybeSingle();
        const existing = await findCase();
        if (existing.error) return failed;
        if (existing.data) return { dossier: existing.data.id };
        const { data, error } = await db.from("insolvency_cases").insert({
          company: listing.company, city: listing.city || null, source_url: listing.url, curator_id: null,
          case_number: null, declared_on: listing.status === "uitgesproken" ? listing.date : null,
          ...fields(analyse({ name: listing.company })),
        }).select("id").single();
        if (error?.code === "23505") {
          const concurrent = await findCase();
          return concurrent.data ? { dossier: concurrent.data.id } : failed;
        }
        if (error) return failed;
        revalidatePath(trackerPath);
        return { dossier: data.id };
      }
      case "curator": {
        const { name, office, email, phone } = entry;
        const { error } = await db.from("insolvency_curators").insert({ name, office, email, phone });
        if (error) return failed;
        break;
      }
      case "relationship": {
        const { office, email, phone, relationship } = entry;
        const { error } = await db.from("insolvency_curators").update({ office, email, phone, relationship })
          .eq("id", entry.id).select("id").single();
        if (error) return failed;
        break;
      }
      case "new": {
        const { company, case_number, city, declared_on, source_url, curator_id, sbi, report } = entry;
        const signals = analyse({ name: company, sbi, report });
        const { data, error } = await db.from("insolvency_cases").insert({
          company, case_number, city, declared_on, source_url, curator_id, ...fields(signals),
        }).select("id").single();
        if (error?.code === "23505") return { error: "Dit zaaknummer of deze bron staat al in de tracker." };
        if (error) return failed;
        revalidatePath(trackerPath);
        return { dossier: data.id };
      }
      case "review": {
        const { id, revision, stage, ownership, evidence, sale_url, follow_up, curator_id, case_number, declared_on } = entry;
        if (ownership !== "unknown" && !evidence) return { error: "Vul in hoe en wanneer het eigendom is gecontroleerd." };
        const update = db.from("insolvency_cases").update({
          stage, ownership, evidence, sale_url, follow_up, curator_id, seen_at: new Date().toISOString(),
          ...(case_number ? { case_number } : {}), ...(declared_on ? { declared_on } : {}),
        }).eq("id", id).eq("revision", revision);
        if (case_number) update.is("case_number", null);
        if (declared_on) update.is("declared_on", null);
        const { data, error } = await update.select("id").maybeSingle();
        if (error?.code === "23505") return { error: "Dit zaaknummer staat al in de tracker." };
        if (error) return failed;
        if (!data) return { error: "Het dossier is intussen gewijzigd. Vernieuw de pagina en controleer de wijzigingen." };
        break;
      }
      case "event": {
        const { id, kind, note, request_id } = entry;
        const amount = kind === "bid" ? parseEuroAmountToCents(entry.amount ?? "") : null;
        if (kind === "bid" && (!amount || amount > 9_999_999_999)) return { error: "Geef een geldig positief bod op in euro’s, zonder duizendtallenpunten." };
        const { error } = await db.rpc("log_insolvency_event", {
          p_case_id: id, p_kind: kind, p_note: note, p_amount_cents: amount, p_request_id: request_id,
        });
        if (error?.message === "bid_not_allowed") return { error: "Controleer of het dossier open is en het eigendom met bewijs is vastgelegd." };
        if (error) return failed;
      }
    }
    revalidatePath(trackerPath);
    revalidatePath(trackerPath + "/[id]", "page");
    return { success: true };
  } catch {
    return failed;
  }
}
