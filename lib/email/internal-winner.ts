import "server-only";

import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { formatRegistration } from "@/lib/applications/schema";
import { formatEuroCents } from "@/lib/bids/amount";
import { getAppUrl } from "@/lib/config/app-url";
import { formatAmsterdamDateTime } from "@/lib/time/format";

// A public business contact address already used throughout the website.
// Do not widen personal-data delivery to all general application-alert recipients.
export const INTERNAL_WINNER_RECIPIENT = "info@thijskooptuwauto.nl";
const SOURCE_EVENT = "bid_round.winner_reserved";
export const INTERNAL_WINNER_EVENT = "bid_round.internal_winner_reserved";
const uuid = z.string().uuid();
const timestamp = z.string().datetime({ offset: true });
const amount = z.number().int().positive().safe();
const optionalText = z.string().nullable().optional();
const itemSchema = z.object({
  event_type: z.string(), entity_type: z.literal("bid_round"), entity_id: uuid,
  recipient: z.string().email(), idempotency_key: z.string(),
  payload: z.object({ listing_id: uuid, reservation_id: uuid }),
});
type Item = { event_type: string; entity_type: string; entity_id: string; recipient: string; idempotency_key: string; payload: unknown };

function internalKey(roundId: string) {
  return `${INTERNAL_WINNER_EVENT}:${roundId}:${createHash("md5").update(INTERNAL_WINNER_RECIPIENT).digest("hex")}`;
}
function eligible(condition: unknown): asserts condition {
  if (!condition) throw new Error("notification_not_eligible");
}
function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

async function read<S extends z.ZodTypeAny>(admin: SupabaseClient, table: string, id: string, columns: string, schema: S): Promise<z.output<S>> {
  const { data, error } = await admin.from(table).select(columns).eq("id", id).maybeSingle();
  if (error) throw new Error("notification_data_unavailable");
  eligible(data);
  const parsed = schema.safeParse(data);
  if (!parsed.success || parsed.data.id !== id) throw new Error("notification_data_unavailable");
  return parsed.data;
}
async function assertInternalRecipient(admin: SupabaseClient) {
  const { data, error } = await admin.from("application_alert_recipients").select("email,enabled")
    .eq("email", INTERNAL_WINNER_RECIPIENT).eq("enabled", true).maybeSingle();
  if (error) throw new Error("notification_data_unavailable");
  eligible(data?.email === INTERNAL_WINNER_RECIPIENT && data.enabled === true);
}

/** Derive a separate durable message from the claimed transactional winner
 * event. The original dealer mail is never CC'd and contains no seller data.
 * The unique outbox key survives concurrent workers and provider retries.
 */
export async function enqueueInternalWinnerNotification(admin: SupabaseClient, source: Item) {
  const parsed = itemSchema.safeParse(source);
  if (!parsed.success || parsed.data.event_type !== SOURCE_EVENT
    || parsed.data.idempotency_key !== `${SOURCE_EVENT}:${parsed.data.entity_id}`) throw new Error("notification_invalid");
  const item = parsed.data;
  const { error } = await admin.from("notification_outbox").upsert({
    event_type: INTERNAL_WINNER_EVENT, entity_type: "bid_round", entity_id: item.entity_id,
    recipient: INTERNAL_WINNER_RECIPIENT, payload: item.payload, idempotency_key: internalKey(item.entity_id),
  }, { onConflict: "idempotency_key", ignoreDuplicates: true, defaultToNull: false });
  if (error) throw new Error("notification_internal_winner_enqueue_failed");
}

const roundSchema = z.object({ id: uuid, listing_id: uuid, status: z.string(), outcome_status: z.string(), highest_bid_id: uuid.nullable(), ends_at: timestamp, closed_at: timestamp.nullable() });
const reservationSchema = z.object({ id: uuid, bid_round_id: uuid, bid_id: uuid, company_id: uuid, status: z.string(), amount_cents: amount, reserved_at: timestamp });
const listingSchema = z.object({ id: uuid, application_id: uuid, vehicle_revision_id: uuid, status: z.string() });
const applicationSchema = z.object({ id: uuid, vehicle_id: uuid, seller_contact_id: uuid, public_reference: z.string().regex(/^[0-9a-f]{24}$/), archived_at: timestamp.nullable(), sold_at: timestamp.nullable() });
const bidSchema = z.object({ id: uuid, bid_round_id: uuid, company_id: uuid, amount_cents: amount });
const revisionSchema = z.object({
  id: uuid, vehicle_id: uuid,
  snapshot: z.object({
    vehicle: z.object({ registration: z.string().trim().min(1).max(16), make: optionalText, model: optionalText, variant: optionalText, year: z.number().int().nullable().optional(), fuelType: optionalText, color: optionalText, vehicleType: optionalText }),
    condition: z.object({ mileageKm: z.number().int().nonnegative().nullable().optional(), keyCount: z.number().int().nonnegative().nullable().optional(), damageDescription: optionalText, technicalIssues: optionalText, maintenanceDescription: optionalText, remarks: optionalText }).optional(),
  }),
});
const sellerSchema = z.object({ id: uuid, full_name: z.string(), email: z.string(), phone: z.string(), postal_code: z.string() });
const companySchema = z.object({ id: uuid, legal_name: z.string(), trade_name: z.string().nullable(), kvk_number: z.string(), contact_name: z.string(), email: z.string(), phone: z.string(), street: z.string(), house_number: z.string(), postal_code: z.string(), city: z.string(), status: z.string() });

async function winnerContext(admin: SupabaseClient, roundId: string, listingId: string, reservationId: string) {
  const round = await read(admin, "bid_rounds", roundId, "id,listing_id,status,outcome_status,highest_bid_id,ends_at,closed_at", roundSchema);
  eligible(round.listing_id === listingId && round.status === "closed" && round.outcome_status === "closed_with_winner" && round.closed_at !== null && Date.parse(round.ends_at) <= Date.now());
  const reservation = await read(admin, "winner_reservations", reservationId, "id,bid_round_id,bid_id,company_id,status,amount_cents,reserved_at", reservationSchema);
  eligible(reservation.bid_round_id === round.id && reservation.status === "reserved" && reservation.bid_id === round.highest_bid_id);
  const bid = await read(admin, "bids", reservation.bid_id, "id,bid_round_id,company_id,amount_cents", bidSchema);
  eligible(bid.bid_round_id === round.id && bid.company_id === reservation.company_id && bid.amount_cents === reservation.amount_cents);
  const listing = await read(admin, "listings", round.listing_id, "id,application_id,vehicle_revision_id,status", listingSchema);
  eligible(listing.status === "published");
  const application = await read(admin, "applications", listing.application_id, "id,vehicle_id,seller_contact_id,public_reference,archived_at,sold_at", applicationSchema);
  eligible(application.archived_at === null && application.sold_at === null);
  const latest = await admin.from("bid_rounds").select("id").eq("listing_id", listing.id)
    .neq("status", "cancelled").order("created_at", { ascending: false }).order("id", { ascending: false }).limit(1).maybeSingle();
  if (latest.error) throw new Error("notification_data_unavailable");
  eligible(latest.data?.id === round.id);
  return { round, reservation, listing, application };
}

type Section = { title: string; rows: [string, string | number | null | undefined][] };
function render(sections: Section[], subject: string, path: string, warning: string | null) {
  const logo = new URL("/tkua-logo.png", getAppUrl()).toString();
  const url = new URL(path, getAppUrl()).toString();
  const intro = "De biedronde is afgesloten en er is een winnaar vastgelegd. Neem contact op met de verkoper en de winnende garage voor de afhandeling.";
  const closing = "Dit is een winnaarreservering, geen definitieve koop. Bekijk foto's, biedhistorie en overige dossiergegevens in het beveiligde beheerportaal.";
  const value = (v: string | number | null | undefined) => v == null || v === "" ? "Niet ingevuld" : String(v);
  const text = [subject, intro, ...sections.map(section => [section.title, ...section.rows.map(([label, v]) => `${label}: ${value(v)}`)].join("\n")), ...(warning ? [warning] : []), closing, url].join("\n\n");
  const html = `<!doctype html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#111"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="640" cellpadding="0" cellspacing="0" style="width:100%;max-width:640px;background:white;border-radius:16px"><tr><td style="padding:24px;background:#090909;border-bottom:4px solid #ff8a00"><img src="${escapeHtml(logo)}" alt="Thijs koopt uw auto" width="96" style="display:block;border:0"></td></tr><tr><td style="padding:24px;font-size:15px;line-height:1.6"><h1 style="font-size:26px;margin:0 0 16px">Auto gewonnen in de veiling</h1><p>${escapeHtml(intro)}</p>${sections.map(section => `<h2 style="margin:26px 0 8px;font-size:20px">${escapeHtml(section.title)}</h2><table width="100%" cellpadding="8" cellspacing="0" style="border-collapse:collapse;table-layout:fixed">${section.rows.map(([label,v]) => `<tr><th scope="row" style="width:38%;text-align:left;color:#475569;font-weight:normal;border-bottom:1px solid #e2e8f0;vertical-align:top">${escapeHtml(label)}</th><td style="border-bottom:1px solid #e2e8f0;overflow-wrap:anywhere;white-space:pre-wrap">${escapeHtml(value(v))}</td></tr>`).join("")}</table>`).join("")}${warning ? `<p style="padding:12px;background:#fff3df;font-weight:bold">${escapeHtml(warning)}</p>` : ""}<p style="margin-top:24px"><a href="${escapeHtml(url)}" style="display:inline-block;padding:14px 20px;background:#ff8a00;border-radius:8px;color:#111;text-decoration:none;font-weight:bold">Open dossier in afhandeling</a></p><p style="color:#475569">${escapeHtml(closing)}</p></td></tr></table></td></tr></table></body></html>`;
  return { subject, text, html };
}

async function loadContent(admin: SupabaseClient, input: Item) {
  const parsed = itemSchema.safeParse(input);
  if (!parsed.success || parsed.data.event_type !== INTERNAL_WINNER_EVENT || parsed.data.recipient !== INTERNAL_WINNER_RECIPIENT
    || parsed.data.idempotency_key !== internalKey(parsed.data.entity_id)) throw new Error("notification_invalid");
  const item = parsed.data;
  // Personal contacts must never be loaded for an unapproved mailbox.
  await assertInternalRecipient(admin);
  const initial = await winnerContext(admin, item.entity_id, item.payload.listing_id, item.payload.reservation_id);
  const [revision, seller, company] = await Promise.all([
    read(admin, "vehicle_revisions", initial.listing.vehicle_revision_id, "id,vehicle_id,snapshot", revisionSchema),
    read(admin, "seller_contacts", initial.application.seller_contact_id, "id,full_name,email,phone,postal_code", sellerSchema),
    read(admin, "companies", initial.reservation.company_id, "id,legal_name,trade_name,kvk_number,contact_name,email,phone,street,house_number,postal_code,city,status", companySchema),
  ]);
  eligible(revision.vehicle_id === initial.application.vehicle_id);
  // Recheck the revocable scope and the recipient after loading details.
  const current = await winnerContext(admin, item.entity_id, item.payload.listing_id, item.payload.reservation_id);
  eligible(current.application.id === initial.application.id && current.application.vehicle_id === revision.vehicle_id
    && current.application.seller_contact_id === seller.id && current.listing.vehicle_revision_id === revision.id
    && current.reservation.company_id === company.id && current.reservation.bid_id === initial.reservation.bid_id
    && current.reservation.amount_cents === initial.reservation.amount_cents);
  await assertInternalRecipient(admin);

  const v = revision.snapshot.vehicle, c = revision.snapshot.condition;
  const name = [v.make, v.model].filter(Boolean).join(" ").replace(/[\r\n]/g, " ").trim() || "Auto";
  const plate = formatRegistration(v.registration).replace(/[\r\n]/g, "");
  const sections: Section[] = [
    { title: "Veilingresultaat", rows: [
      ["Winnend bod", formatEuroCents(current.reservation.amount_cents)],
      ["Veiling afgelopen", formatAmsterdamDateTime(current.round.ends_at)],
      ["Winnaar vastgelegd", formatAmsterdamDateTime(current.reservation.reserved_at)],
      ["Aanvraagnummer", current.application.public_reference],
      ["Status", "Winnaar vastgelegd · in afhandeling"],
    ] },
    { title: "Voertuiggegevens", rows: [
      ["Kenteken", plate], ["Merk", v.make], ["Model", v.model], ["Uitvoering", v.variant],
      ["Bouwjaar", v.year], ["Brandstof", v.fuelType], ["Kleur", v.color], ["Voertuigtype", v.vehicleType],
      ["Kilometerstand", c?.mileageKm == null ? null : `${c.mileageKm.toLocaleString("nl-NL")} km`], ["Aantal sleutels", c?.keyCount],
      ["Schade", c?.damageDescription], ["Technische gebreken", c?.technicalIssues], ["Onderhoud", c?.maintenanceDescription], ["Opties en opmerkingen", c?.remarks],
    ] },
    { title: "Winnende garage", rows: [
      ["Bedrijf", company.trade_name || company.legal_name], ["Juridische naam", company.legal_name], ["KvK", company.kvk_number],
      ["Contactpersoon", company.contact_name], ["Telefoon", company.phone], ["E-mail", company.email],
      ["Adres", `${company.street} ${company.house_number}, ${company.postal_code} ${company.city}`],
    ] },
    { title: "Verkoper", rows: [["Naam", seller.full_name], ["Telefoon", seller.phone], ["E-mail", seller.email], ["Postcode", seller.postal_code]] },
  ];
  return render(sections, `Auto gewonnen: ${name} – ${plate}`, `/beheer/aanvragen/${current.application.id}?tab=follow_up`,
    company.status === "approved" ? null : "Let op: de winnende garage is momenteel niet goedgekeurd. Controleer het dossier voordat u verdere afspraken maakt.");
}

export async function loadInternalWinnerEmail(admin: SupabaseClient, input: Item) {
  try {
    return await loadContent(admin, input);
  } catch (error) {
    if (error instanceof Error && /^notification_(invalid|not_eligible|data_unavailable)$/.test(error.message)) throw error;
    throw new Error("notification_data_unavailable");
  }
}
