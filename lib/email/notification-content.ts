import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { formatEuroCents } from "@/lib/bids/amount";
import { getAppUrl } from "@/lib/config/app-url";
import { formatAmsterdamDateTime } from "@/lib/time/format";

const uuid = z.string().uuid().transform(value => value.toLowerCase());
const timestamp = z.string().datetime({ offset: true });
const notificationSchema = z.object({
  event_type: z.string(), entity_type: z.string(), entity_id: uuid,
  recipient: z.string().trim().email().transform(value => value.toLowerCase()),
  payload: z.record(z.unknown()), idempotency_key: z.string().min(1).max(300),
});
type Notification = z.infer<typeof notificationSchema>;
export type NotificationContentItem = {
  event_type: string; entity_type: string; entity_id: string;
  recipient: string; payload: unknown; idempotency_key: string;
};
const applicationSchema = z.object({
  id: uuid, seller_contact_id: uuid, public_reference: z.string().regex(/^[0-9a-f]{24}$/),
  archived_at: timestamp.nullable(), sold_at: timestamp.nullable(),
});
const companySchema = z.object({ id: uuid, email: z.string().trim().email(), status: z.string() });
const listingSchema = z.object({ id: uuid, application_id: uuid, vehicle_revision_id: uuid, status: z.string() });
const outbidVehicleSchema = z.object({ id: uuid, snapshot: z.object({ vehicle: z.object({ registration: z.string().trim().min(1).max(16), make: z.string().max(160).nullable(), model: z.string().max(160).nullable() }) }) });
const roundSchema = z.object({
  id: uuid, listing_id: uuid, status: z.string(), outcome_status: z.string(),
  starts_at: timestamp, ends_at: timestamp, highest_bid_id: uuid.nullable(),
});
const bidSchema = z.object({ id: uuid, bid_round_id: uuid, company_id: uuid, amount_cents: z.number().int().positive().safe() });
const reservationSchema = z.object({ id: uuid, bid_round_id: uuid, company_id: uuid, status: z.string() });
const appointmentSchema = z.object({
  id: uuid, application_id: uuid, winner_reservation_id: uuid, status: z.string(),
  response_due_at: timestamp.nullable(), seller_responded_at: timestamp.nullable(),
});
const inspectionSchema = z.object({ id: uuid, application_id: uuid, company_id: uuid, status: z.string() });
const supportedEvents: Record<string, string> = {
  "bid.placed": "bid", "bid.outbid": "bid", "bid_round.closed": "bid_round",
  "bid_round.outbid_digest": "bid_round", "bid_round.ending_reminder": "bid_round",
  "bid_round.winner_reserved": "bid_round", "bid_round.restarted": "bid_round",
  "bid_round.vehicle_updated": "bid_round",
  "bid_round.reservation_released": "winner_reservation", "appointment.proposed": "appointment",
  "appointment.seller_response": "appointment", "inspection.recorded": "inspection",
  "price_adjustment.seller_response": "price_adjustment_proposal",
  "sale_agreement.seller_response": "sale_agreement", "sale_agreement.dealer_response": "sale_agreement",
  "complaint.received": "complaint", "complaint.updated": "complaint",
  "company.status_changed": "company",
};

function eligible(condition: unknown): asserts condition {
  if (!condition) throw new Error("notification_not_eligible");
}
function payloadId(item: Notification, field: string, expected: string, required = true) {
  if (!required && item.payload[field] === undefined) return;
  const parsed = uuid.safeParse(item.payload[field]);
  if (!parsed.success || parsed.data !== expected) throw new Error("notification_invalid");
}
function keyIs(item: Notification, expected: string) {
  if (item.idempotency_key !== expected) throw new Error("notification_invalid");
}

async function read<S extends z.ZodTypeAny>(admin: SupabaseClient, table: string, id: string, columns: string, schema: S): Promise<z.output<S>> {
  const result = await admin.from(table).select(columns).eq("id", id).maybeSingle();
  if (result.error) throw new Error("notification_data_unavailable");
  eligible(result.data);
  const parsed = schema.safeParse(result.data);
  if (!parsed.success || parsed.data.id !== id) throw new Error("notification_data_unavailable");
  return parsed.data;
}
const application = (admin: SupabaseClient, id: string) => read(admin, "applications", id, "id,seller_contact_id,public_reference,archived_at,sold_at", applicationSchema);
const round = (admin: SupabaseClient, id: string) => read(admin, "bid_rounds", id, "id,listing_id,status,outcome_status,starts_at,ends_at,highest_bid_id", roundSchema);
const bid = (admin: SupabaseClient, id: string) => read(admin, "bids", id, "id,bid_round_id,company_id,amount_cents", bidSchema);
const reservation = (admin: SupabaseClient, id: string) => read(admin, "winner_reservations", id, "id,bid_round_id,company_id,status", reservationSchema);

async function roundContext(admin: SupabaseClient, id: string) {
  const currentRound = await round(admin, id);
  const listing = await read(admin, "listings", currentRound.listing_id, "id,application_id,vehicle_revision_id,status", listingSchema);
  return { round: currentRound, listing, application: await application(admin, listing.application_id) };
}
async function sellerPath(admin: SupabaseClient, item: Notification, current: z.infer<typeof applicationSchema>) {
  const seller = await read(admin, "seller_contacts", current.seller_contact_id, "id,email", z.object({ id: uuid, email: z.string().trim().email() }));
  eligible(seller.email.toLowerCase() === item.recipient);
  return "/contact";
}
async function companyPath(admin: SupabaseClient, item: Notification, id: string, pathname: string) {
  const company = await read(admin, "companies", id, "id,email,status", companySchema);
  eligible(company.status === "approved" && company.email.toLowerCase() === item.recipient);
  return pathname;
}
async function isCurrentRound(admin: SupabaseClient, current: z.infer<typeof roundSchema>) {
  const result = await admin.from("bid_rounds").select("id").eq("listing_id", current.listing_id)
    .neq("status", "cancelled").order("created_at", { ascending: false }).order("id", { ascending: false }).limit(1).maybeSingle();
  if (result.error) throw new Error("notification_data_unavailable");
  eligible(result.data?.id === current.id);
}
async function liveRound(admin: SupabaseClient, context: Awaited<ReturnType<typeof roundContext>>) {
  const now = Date.now();
  eligible(context.listing.status === "published" && context.application.archived_at === null && context.application.sold_at === null
    && context.round.status === "active" && context.round.outcome_status === "pending"
    && Date.parse(context.round.starts_at) <= now && Date.parse(context.round.ends_at) > now);
  await isCurrentRound(admin, context.round);
}
function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character] ?? character);
}
function remainingAuctionTime(milliseconds: number) {
  const minutes = Math.floor(milliseconds / 60_000);
  if (minutes < 1) return "Minder dan 1 minuut";
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return [hours ? `${hours} uur` : "", remainder ? `${remainder} ${remainder === 1 ? "minuut" : "minuten"}` : ""].filter(Boolean).join(" en ");
}
function message(subject: string, paragraphs: string[], pathname: string, buttonLabel = "Open het beveiligde portaal") {
  const url = new URL(pathname, getAppUrl()).toString();
  const logo = new URL("/tkua-logo.png", getAppUrl()).toString();
  const sellerContact = pathname === "/contact";
  const text = [subject, ...paragraphs, sellerContact ? `Neem contact op met Thijs voor de verdere afhandeling: ${url}` : `Bekijk de actuele gegevens in het beveiligde portaal: ${url}`, "Met vriendelijke groet,", "Thijs Bongers", "Thijs koopt uw auto", "0314-642419", "info@thijskooptuwauto.nl"].join("\n\n");
  const html = `<!doctype html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(subject)}</title></head><body style="margin:0;padding:0;background-color:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#111111"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px"><table role="presentation" width="640" cellpadding="0" cellspacing="0" style="width:100%;max-width:640px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:16px"><tr><td style="padding:24px;background-color:#090909;border-bottom:4px solid #ff8a00;border-radius:16px 16px 0 0"><img src="${escapeHtml(logo)}" alt="Thijs koopt uw auto" width="96" height="97" style="display:block;width:96px;height:auto;border:0"></td></tr><tr><td style="padding:24px;font-size:16px;line-height:1.7"><h1 style="margin:0 0 20px;font-size:26px;line-height:1.3">${escapeHtml(subject)}</h1>${paragraphs.map(paragraph => `<p style="margin:0 0 16px">${escapeHtml(paragraph)}</p>`).join("")}<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0"><tr><td style="border-radius:8px;background-color:#ff8a00"><a href="${escapeHtml(url)}" style="display:inline-block;padding:14px 20px;color:#111111;font-weight:bold;text-decoration:none">${escapeHtml(sellerContact ? "Contact met Thijs" : buttonLabel)}</a></td></tr></table><p style="margin:0">Met vriendelijke groet,<br><strong>Thijs Bongers</strong><br>Thijs koopt uw auto<br><a href="tel:+31314642419" style="color:#a64b00">0314-642419</a><br><a href="mailto:info@thijskooptuwauto.nl" style="color:#a64b00">info@thijskooptuwauto.nl</a></p></td></tr></table></td></tr></table></body></html>`;
  return { subject, html, text };
}

async function auctionProgressMessage(admin: SupabaseClient, item: Notification, context: Awaited<ReturnType<typeof roundContext>>, companyId: string, kind: "direct" | "digest" | "reminder") {
  await liveRound(admin, context);
  const participation = await admin.from("bids").select("id").eq("bid_round_id", context.round.id).eq("company_id", companyId).limit(1).maybeSingle();
  if (participation.error) throw new Error("notification_data_unavailable");
  eligible(participation.data && context.round.highest_bid_id);
  const path = await companyPath(admin, item, companyId, `/dealer/aanbod/${context.listing.id}`);
  const revision = await read(admin, "vehicle_revisions", context.listing.vehicle_revision_id, "id,snapshot", outbidVehicleSchema);
  const latest = await roundContext(admin, context.round.id);
  eligible(latest.listing.id === context.listing.id && latest.listing.application_id === context.listing.application_id
    && latest.listing.vehicle_revision_id === revision.id);
  await liveRound(admin, latest);
  eligible(latest.round.highest_bid_id);
  const highest = await bid(admin, latest.round.highest_bid_id);
  eligible(highest.bid_round_id === latest.round.id && highest.company_id !== companyId);
  await companyPath(admin, item, companyId, path);
  const remaining = Date.parse(latest.round.ends_at) - Date.now();
  eligible(remaining > 0);
  // No digest in the final ten minutes; the one-time reminder is only in the
  // final five minutes. Losing the lead is urgent throughout the auction.
  if (kind === "digest") eligible(remaining > 10 * 60_000);
  if (kind === "reminder") eligible(remaining <= 5 * 60_000);
  const vehicle = revision.snapshot.vehicle;
  const vehicleName = [vehicle.make, vehicle.model].filter(Boolean).join(" ").trim() || "Auto";
  const subject = kind === "direct" ? "Je bent overboden" : kind === "digest" ? "Nieuw hoogste bod op jouw veiling" : "Laatste kans: jouw veiling loopt bijna af";
  const intro = kind === "direct" ? `Een andere garage heeft een hoger bod geplaatst op ${vehicleName} (${vehicle.registration}).`
    : kind === "digest" ? `Het hoogste bod op ${vehicleName} (${vehicle.registration}) is gewijzigd. Hier is één gebundelde update.`
    : `De veiling voor ${vehicleName} (${vehicle.registration}) sluit binnen vijf minuten. Je hebt niet het hoogste bod.`;
  return message(subject, [
    intro,
    `Hoogste bod: ${formatEuroCents(highest.amount_cents)}.`,
    `Resterende looptijd: ${remainingAuctionTime(remaining)}.`,
    `De veiling sluit op ${formatAmsterdamDateTime(latest.round.ends_at)} uur (Nederlandse tijd).`,
    "Het bedrag en de resterende looptijd zijn een momentopname bij het opstellen van deze e-mail. Bekijk de actuele stand in het dealerportaal.",
  ], path, "Bekijk veiling en bied opnieuw");
}

async function loadContent(admin: SupabaseClient, input: NotificationContentItem) {
  const parsed = notificationSchema.safeParse(input);
  if (!parsed.success) throw new Error("notification_invalid");
  const item = parsed.data;
  // This event is produced only by the retired payment simulator, never by a live payment provider.
  if (item.event_type === "payment.status_changed" || item.payload.environment === "test") throw new Error("notification_test_disabled");
  const expectedEntity = supportedEvents[item.event_type];
  if (!expectedEntity) throw new Error("notification_unsupported");
  if (item.entity_type !== expectedEntity) throw new Error("notification_invalid");

  if (item.event_type === "company.status_changed") {
    const details = z.object({ company_id: uuid, status: z.enum(["approved", "blocked"]), previous_status: z.enum(["pending", "approved", "blocked"]), changed_at: timestamp, status_version: uuid }).safeParse(item.payload);
    if (!details.success || details.data.company_id !== item.entity_id || details.data.previous_status === details.data.status) throw new Error("notification_invalid");
    keyIs(item, `company.status_changed:${item.entity_id}:${details.data.status}:${details.data.status_version}`);
    const company = await read(admin, "companies", item.entity_id, "id,email,status,status_email_version", companySchema.extend({ status_email_version: uuid.nullable() }));
    eligible(company.email.toLowerCase() === item.recipient && company.status === details.data.status && company.status_email_version === details.data.status_version);
    if (details.data.status === "approved") {
      return message("Je dealeraccount is goedgekeurd", ["Je aanmelding is goedgekeurd. Je kunt nu inloggen in het dealerportaal, de beschikbare auto's bekijken en een bod plaatsen."], "/dealer");
    }
    return details.data.previous_status === "pending"
      ? message("Je dealeraanmelding is geweigerd", ["Je dealeraanmelding is niet goedgekeurd. Je hebt daardoor geen toegang tot het dealerportaal.", "Neem contact op met Thijs als je hierover vragen hebt."], "/dealer/geblokkeerd")
      : message("De toegang tot je dealeraccount is geblokkeerd", ["Je bedrijf heeft momenteel geen toegang tot het dealerportaal.", "Neem contact op met Thijs als je hierover vragen hebt."], "/dealer/geblokkeerd");
  }

  if (item.event_type === "bid_round.vehicle_updated") {
    const details = z.object({ bid_round_id: uuid, listing_id: uuid, revision_id: uuid, company_id: uuid }).safeParse(item.payload);
    if (!details.success || details.data.bid_round_id !== item.entity_id) throw new Error("notification_invalid");
    const context = await roundContext(admin, item.entity_id);
    payloadId(item, "listing_id", context.listing.id);
    keyIs(item, `bid_round.vehicle_updated:${context.round.id}:${details.data.revision_id}:${details.data.company_id}`);
    await liveRound(admin, context);
    eligible(context.listing.vehicle_revision_id === details.data.revision_id);
    const participation = await admin.from("bids").select("id").eq("bid_round_id", context.round.id).eq("company_id", details.data.company_id).limit(1).maybeSingle();
    if (participation.error) throw new Error("notification_data_unavailable");
    eligible(participation.data);
    const path = await companyPath(admin, item, details.data.company_id, `/dealer/aanbod/${context.listing.id}`);
    return message("Voertuiggegevens van je veiling bijgewerkt", [
      "Thijs heeft de voertuiggegevens tijdens de veiling bijgewerkt. Controleer de nieuwe gegevens in het dealerportaal.",
      "Je eerdere bod blijft in de historie staan. Bevestig het opnieuw op de nieuwe gegevens om het mee te laten tellen. Een automatisch maximumbod moet opnieuw worden ingesteld.",
      `De oorspronkelijke eindtijd blijft ${formatAmsterdamDateTime(context.round.ends_at)} (Nederlandse tijd).`,
    ], path, "Bekijk gewijzigde voertuiggegevens");
  }

  if (item.event_type === "bid.placed" || item.event_type === "bid.outbid") {
    const currentBid = await bid(admin, item.entity_id);
    const context = await roundContext(admin, currentBid.bid_round_id);
    payloadId(item, "listing_id", context.listing.id, false);
    if (item.event_type === "bid.placed") {
      keyIs(item, `bid.placed:${currentBid.id}`);
      payloadId(item, "bid_id", currentBid.id, false);
      const path = await companyPath(admin, item, currentBid.company_id, "/dealer/biedingen");
      const amount = formatEuroCents(currentBid.amount_cents);
      return message(`Je bod van ${amount} is opgeslagen`, ["Je bod is goed ontvangen. Bekijk je biedingen en de actuele status in het dealerportaal.", "Deze bevestiging is geen toewijzing of koopovereenkomst."], path);
    }
    await liveRound(admin, context);
    payloadId(item, "bid_round_id", context.round.id);
    const segments = item.idempotency_key.split(":");
    const recipientCompany = uuid.safeParse(segments[2]);
    if (segments.length !== 3 || segments[0] !== "bid.outbid" || segments[1] !== currentBid.id || !recipientCompany.success) throw new Error("notification_invalid");
    eligible(recipientCompany.data !== currentBid.company_id);
    return auctionProgressMessage(admin, item, context, recipientCompany.data, "direct");
  }

  if (item.event_type === "bid_round.outbid_digest" || item.event_type === "bid_round.ending_reminder") {
    const company = uuid.safeParse(item.payload.company_id);
    if (!company.success) throw new Error("notification_invalid");
    payloadId(item, "bid_round_id", item.entity_id);
    const context = await roundContext(admin, item.entity_id);
    payloadId(item, "listing_id", context.listing.id);
    if (item.event_type === "bid_round.ending_reminder") {
      keyIs(item, `bid_round.ending_reminder:${context.round.id}:${company.data}`);
      return auctionProgressMessage(admin, item, context, company.data, "reminder");
    }
    const predecessor = item.payload.predecessor;
    if (predecessor !== "first" && !uuid.safeParse(predecessor).success) throw new Error("notification_invalid");
    keyIs(item, `bid_round.outbid_digest:${context.round.id}:${company.data}:${predecessor}`);
    const sourceBid = uuid.safeParse(item.payload.source_bid_id);
    if (!sourceBid.success) throw new Error("notification_invalid");
    const trigger = await bid(admin, sourceBid.data);
    eligible(trigger.bid_round_id === context.round.id && trigger.company_id !== company.data);
    return auctionProgressMessage(admin, item, context, company.data, "digest");
  }

  if (["bid_round.closed", "bid_round.restarted", "bid_round.winner_reserved"].includes(item.event_type)) {
    const context = await roundContext(admin, item.entity_id);
    eligible(context.application.archived_at === null);
    if (item.event_type === "bid_round.winner_reserved") {
      keyIs(item, `bid_round.winner_reserved:${context.round.id}`);
      payloadId(item, "listing_id", context.listing.id);
      const reservedId = uuid.safeParse(item.payload.reservation_id);
      if (!reservedId.success) throw new Error("notification_invalid");
      const reserved = await read(admin, "winner_reservations", reservedId.data, "id,bid_round_id,company_id,status,bid_id,amount_cents", reservationSchema.extend({ bid_id: uuid, amount_cents: z.number().int().positive().safe() }));
      eligible(context.application.sold_at === null && reserved.bid_round_id === context.round.id && reserved.status === "reserved" && context.round.status === "closed" && context.round.outcome_status === "closed_with_winner" && context.round.highest_bid_id === reserved.bid_id);
      const winning = await bid(admin, reserved.bid_id);
      eligible(winning.bid_round_id === context.round.id && winning.company_id === reserved.company_id && winning.amount_cents === reserved.amount_cents);
      const revision = await read(admin, "vehicle_revisions", context.listing.vehicle_revision_id, "id,snapshot", outbidVehicleSchema);
      const current = await roundContext(admin, context.round.id);
      eligible(current.application.archived_at === null && current.application.sold_at === null
        && current.round.status === "closed" && current.round.outcome_status === "closed_with_winner"
        && current.round.highest_bid_id === reserved.bid_id && current.listing.vehicle_revision_id === revision.id);
      await isCurrentRound(admin, current.round);
      const currentReservation = await reservation(admin, reserved.id);
      eligible(currentReservation.status === "reserved" && currentReservation.company_id === reserved.company_id && currentReservation.bid_round_id === current.round.id);
      const path = await companyPath(admin, item, reserved.company_id, "/dealer/gewonnen");
      const vehicle = revision.snapshot.vehicle;
      const name = [vehicle.make, vehicle.model].filter(Boolean).join(" ").trim() || "Auto";
      return message("Gefeliciteerd, je hebt de veiling gewonnen!", [
        `Jouw bedrijf heeft het hoogste geldige bod uitgebracht op ${name} (${vehicle.registration}).`,
        `Winnend bod: ${formatEuroCents(reserved.amount_cents)}.`,
        "Thijs neemt contact op voor de verdere afhandeling. Bekijk het gewonnen dossier in het dealerportaal voor de volgende stappen, zoals de afspraak en inspectie.",
        "Het winnen van de biedronde is een winnaarreservering en nog geen definitieve koopovereenkomst. De koopprijs en overdracht worden afzonderlijk overeengekomen.",
      ], path, "Bekijk je gewonnen dossier");
    }
    payloadId(item, "application_id", context.application.id);
    keyIs(item, `${item.event_type}:seller:${context.round.id}`);
    if (item.event_type === "bid_round.restarted") {
      await liveRound(admin, context);
      return message("De biedronde voor je auto is opnieuw gestart", ["Thijs heeft een nieuwe biedronde voor je auto geopend. Neem contact op met Thijs als je vragen hebt."], await sellerPath(admin, item, context.application));
    }
    eligible(context.round.status === "closed" && ["closed_no_bids", "closed_with_winner"].includes(context.round.outcome_status));
    await isCurrentRound(admin, context.round);
    return message("De biedronde voor je auto is afgerond", ["De biedronde is gesloten. Thijs bespreekt de uitkomst en eventuele vervolgstappen persoonlijk met je."], await sellerPath(admin, item, context.application));
  }

  if (item.event_type === "bid_round.reservation_released") {
    const reserved = await reservation(admin, item.entity_id);
    eligible(reserved.status === "released");
    keyIs(item, `bid_round.reservation_released:${reserved.id}`);
    const context = await roundContext(admin, reserved.bid_round_id);
    payloadId(item, "application_id", context.application.id);
    return message("De eerdere reservering is vervallen", ["De eerdere reservering voor jouw bedrijf is vrijgegeven. Bekijk de actuele status in het dealerportaal."], await companyPath(admin, item, reserved.company_id, "/dealer/gewonnen"));
  }

  if (item.event_type.startsWith("appointment.")) {
    const current = await read(admin, "appointments", item.entity_id, "id,application_id,winner_reservation_id,status,response_due_at,seller_responded_at", appointmentSchema);
    const currentApplication = await application(admin, current.application_id);
    eligible(currentApplication.archived_at === null);
    payloadId(item, "application_id", currentApplication.id);
    const proposalId = item.event_type === "appointment.proposed" ? uuid.safeParse(item.payload.proposal_id) : uuid.safeParse(item.idempotency_key.split(":")[1]);
    if (!proposalId.success) throw new Error("notification_invalid");
    const proposal = await read(admin, "appointment_proposals", proposalId.data, "id,appointment_id,status", z.object({ id: uuid, appointment_id: uuid, status: z.string() }));
    eligible(proposal.appointment_id === current.id);
    keyIs(item, `${item.event_type}:${proposal.id}`);
    if (item.event_type === "appointment.proposed") {
      eligible(currentApplication.sold_at === null && current.status === "proposed" && proposal.status === "active" && (current.response_due_at === null || Date.parse(current.response_due_at) > Date.now()));
      return message("Er staat een afspraakvoorstel voor je klaar", ["Er zijn momenten voorgesteld voor de afspraak over je auto. Reageer op deze e-mail of neem contact op met Thijs om de mogelijkheden te bespreken."], await sellerPath(admin, item, currentApplication));
    }
    eligible(current.seller_responded_at !== null);
    const reserved = await reservation(admin, current.winner_reservation_id);
    return message("De verkoper heeft gereageerd op de afspraak", ["Er staat een reactie op het afspraakvoorstel in het dossier. Bekijk de actuele afspraak en eventuele vervolgstappen in het dealerportaal."], await companyPath(admin, item, reserved.company_id, "/dealer/gewonnen"));
  }

  if (item.event_type === "inspection.recorded" || item.event_type === "price_adjustment.seller_response") {
    let inspectionId = item.entity_id;
    if (item.event_type === "price_adjustment.seller_response") {
      const adjustment = await read(admin, "price_adjustment_proposals", item.entity_id, "id,inspection_id,status", z.object({ id: uuid, inspection_id: uuid, status: z.enum(["accepted", "declined"]) }));
      keyIs(item, `price_adjustment.seller_response:${adjustment.id}:${adjustment.status}`);
      inspectionId = adjustment.inspection_id;
    } else keyIs(item, `inspection.recorded:${item.entity_id}`);
    const current = await read(admin, "inspections", inspectionId, "id,application_id,company_id,status", inspectionSchema);
    eligible(["completed", "no_show"].includes(current.status));
    const currentApplication = await application(admin, current.application_id);
    eligible(currentApplication.archived_at === null);
    payloadId(item, "application_id", currentApplication.id);
    if (item.event_type === "inspection.recorded") return message("De inspectie van je auto is verwerkt", ["De inspectie is verwerkt. Neem contact op met Thijs om de uitkomst en eventuele vervolgstappen te bespreken."], await sellerPath(admin, item, currentApplication));
    return message("De verkoper heeft gereageerd op het prijsvoorstel", ["De reactie op het prijsvoorstel staat in het dossier. Open het dealerportaal voor de actuele status."], await companyPath(admin, item, current.company_id, "/dealer/gewonnen"));
  }

  if (item.event_type.startsWith("sale_agreement.")) {
    const agreement = await read(admin, "sale_agreements", item.entity_id,
      "id,application_id,winner_reservation_id,seller_confirmed_at,seller_declined_at,dealer_confirmed_at,dealer_declined_at",
      z.object({ id: uuid, application_id: uuid, winner_reservation_id: uuid, seller_confirmed_at: timestamp.nullable(), seller_declined_at: timestamp.nullable(), dealer_confirmed_at: timestamp.nullable(), dealer_declined_at: timestamp.nullable() }));
    const currentApplication = await application(admin, agreement.application_id);
    eligible(currentApplication.archived_at === null);
    payloadId(item, "application_id", currentApplication.id);
    const sellerResponse = item.event_type === "sale_agreement.seller_response";
    const confirmed = sellerResponse ? agreement.seller_confirmed_at : agreement.dealer_confirmed_at;
    const declined = sellerResponse ? agreement.seller_declined_at : agreement.dealer_declined_at;
    eligible(confirmed !== null || declined !== null);
    keyIs(item, `${item.event_type}:${agreement.id}:${declined === null ? "confirmed" : "declined"}`);
    const path = sellerResponse
      ? await companyPath(admin, item, (await reservation(admin, agreement.winner_reservation_id)).company_id, "/dealer/gewonnen")
      : await sellerPath(admin, item, currentApplication);
    return message(sellerResponse ? "De verkoper heeft gereageerd op de koopafhandeling" : "De garage heeft gereageerd op de koopafhandeling", [sellerResponse ? "Er staat een reactie in het dossier. Bekijk de actuele status en eventuele vervolgstappen in het beveiligde portaal." : "De garage heeft gereageerd. Neem contact op met Thijs voor de verdere afhandeling."], path);
  }

  const complaint = await read(admin, "complaints", item.entity_id, "id,application_id,complainant_kind,complainant_company_id,buyer_company_id",
    z.object({ id: uuid, application_id: uuid, complainant_kind: z.string(), complainant_company_id: uuid.nullable(), buyer_company_id: uuid.nullable() }));
  const currentApplication = await application(admin, complaint.application_id);
  let recipientKind: "seller" | "dealer";
  if (item.event_type === "complaint.received") {
    keyIs(item, `complaint.received:${complaint.id}`);
    eligible(complaint.complainant_kind === "seller" || complaint.complainant_kind === "dealer");
    recipientKind = complaint.complainant_kind;
  } else {
    const segments = item.idempotency_key.split(":");
    const target = segments.at(-1);
    const messageKey = segments.length === 3 && segments[0] === "complaint.message" && uuid.safeParse(segments[1]).success;
    const statusPrefix = `complaint.status:${complaint.id}:`;
    const statusTime = item.idempotency_key.slice(statusPrefix.length, -(String(target).length + 1));
    // SQL uses updated_at::text here, so the timestamp itself also contains colons.
    const statusKey = item.idempotency_key.startsWith(statusPrefix)
      && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}(?::?\d{2})?)$/.test(statusTime)
      && Number.isFinite(Date.parse(statusTime.replace(/([+-]\d{2})$/, "$1:00")));
    if ((!messageKey && !statusKey) || (target !== "seller" && target !== "buyer")) throw new Error("notification_invalid");
    if (messageKey) {
      const entry = await read(admin, "complaint_messages", segments[1], "id,complaint_id", z.object({ id: uuid, complaint_id: uuid }));
      eligible(entry.complaint_id === complaint.id);
    }
    recipientKind = target === "seller" ? "seller" : "dealer";
  }
  const companyId = item.event_type === "complaint.received" ? complaint.complainant_company_id : complaint.buyer_company_id;
  if (recipientKind === "dealer") eligible(companyId);
  const path = recipientKind === "seller" ? await sellerPath(admin, item, currentApplication) : await companyPath(admin, item, companyId!, "/dealer/klachten");
  return message(item.event_type === "complaint.received" ? "Je klachtendossier is ontvangen" : "Je klachtendossier is bijgewerkt", [recipientKind === "seller" ? "Neem contact op met Thijs voor de actuele status en verdere afhandeling van je klacht." : "Bekijk de actuele status en berichten in het beveiligde klachtendossier."], path);
}

export async function loadNotificationContent(admin: SupabaseClient, item: NotificationContentItem) {
  try {
    return await loadContent(admin, item);
  } catch (error) {
    if (error instanceof Error && /^notification_(invalid|unsupported|test_disabled|not_eligible|data_unavailable)$/.test(error.message)) throw error;
    throw new Error("notification_data_unavailable");
  }
}
