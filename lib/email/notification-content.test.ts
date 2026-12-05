import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/config/app-url", () => ({ getAppUrl: () => "https://autos.example.test" }));
import { loadNotificationContent, type NotificationContentItem } from "./notification-content";

const id = (value: number) => `10000000-0000-4000-8000-${String(value).padStart(12, "0")}`;
const ids = { application: id(1), seller: id(2), listing: id(3), revision: id(18), round: id(4), company: id(5), competitor: id(6), ownBid: id(7), newBid: id(8), reservation: id(9), appointment: id(10), proposal: id(11), inspection: id(12), adjustment: id(13), agreement: id(14), complaint: id(15), message: id(16), other: id(99) };
const reference = "abcdefabcdefabcdefabcdef";
const statusVersion = id(17);
const sellerEmail = "seller@example.test", companyEmail = "garage@example.test";
type Row = Record<string, unknown>;
function fixture() {
  const tables: Record<string, Row[]> = {
    applications: [{ id: ids.application, seller_contact_id: ids.seller, public_reference: reference, archived_at: null, sold_at: null }],
    seller_contacts: [{ id: ids.seller, email: sellerEmail, full_name: "PRIVATE-SELLER-NAME" }],
    listings: [{ id: ids.listing, application_id: ids.application, vehicle_revision_id: ids.revision, status: "published" }],
    vehicle_revisions: [{ id: ids.revision, snapshot: { vehicle: { registration: "TEST01", make: "Volkswagen", model: "Fox" }, private: "PRIVATE-VEHICLE-DATA" } }],
    bid_rounds: [{ id: ids.round, listing_id: ids.listing, status: "active", outcome_status: "pending", starts_at: "2026-11-29T11:00:00Z", ends_at: "2026-11-30T11:00:00Z", highest_bid_id: ids.newBid, created_at: "2026-11-29T11:00:00Z" }],
    bids: [{ id: ids.ownBid, bid_round_id: ids.round, company_id: ids.company, amount_cents: 1234500 }, { id: ids.newBid, bid_round_id: ids.round, company_id: ids.competitor, amount_cents: 1300000 }],
    companies: [{ id: ids.company, email: companyEmail, status: "approved", updated_at: "2026-11-29T11:00:00.123456+00:00", status_email_version: statusVersion }, { id: ids.competitor, email: "OTHER-GARAGE@example.test", status: "approved" }],
    winner_reservations: [{ id: ids.reservation, bid_round_id: ids.round, company_id: ids.company, status: "reserved", bid_id: ids.ownBid, amount_cents: 1234500 }],
    appointments: [{ id: ids.appointment, application_id: ids.application, winner_reservation_id: ids.reservation, status: "proposed", response_due_at: "2026-11-30T11:00:00Z", seller_responded_at: null }],
    appointment_proposals: [{ id: ids.proposal, appointment_id: ids.appointment, status: "active" }],
    inspections: [{ id: ids.inspection, application_id: ids.application, company_id: ids.company, status: "completed", findings: "PRIVATE-INSPECTION-NOTE" }],
    price_adjustment_proposals: [{ id: ids.adjustment, inspection_id: ids.inspection, status: "accepted", reason: "PRIVATE-ADJUSTMENT-REASON" }],
    sale_agreements: [{ id: ids.agreement, application_id: ids.application, winner_reservation_id: ids.reservation, seller_confirmed_at: "2026-11-29T11:01:00Z", seller_declined_at: null, dealer_confirmed_at: "2026-11-29T11:02:00Z", dealer_declined_at: null }],
    complaints: [{ id: ids.complaint, application_id: ids.application, complainant_kind: "seller", complainant_company_id: null, buyer_company_id: ids.company, summary: "PRIVATE-COMPLAINT-SECRET" }],
    complaint_messages: [{ id: ids.message, complaint_id: ids.complaint, body: "PRIVATE-MESSAGE-SECRET" }],
  };
  const errors = new Set<string>();
  const queries: string[] = [];
  const from = vi.fn((table: string) => {
    queries.push(table);
    const filters: [string, string, unknown][] = [], orders: [string, boolean][] = [];
    let limit = Number.POSITIVE_INFINITY;
    const query = {
      select() { return query; },
      eq(column: string, value: unknown) { filters.push(["eq", column, value]); return query; },
      neq(column: string, value: unknown) { filters.push(["neq", column, value]); return query; },
      order(column: string, options: { ascending: boolean }) { orders.push([column, options.ascending]); return query; },
      limit(value: number) { limit = value; return query; },
      async maybeSingle() {
        if (errors.has(table)) return { data: null, error: { message: "PRIVATE-DATABASE-ERROR" } };
        let rows = (tables[table] ?? []).filter(row => filters.every(([op, column, value]) => op === "eq" ? row[column] === value : row[column] !== value));
        rows = [...rows].sort((left, right) => { for (const [column, ascending] of orders) { const comparison = String(left[column]).localeCompare(String(right[column])); if (comparison) return ascending ? comparison : -comparison; } return 0; });
        return { data: rows.slice(0, limit)[0] ?? null, error: null };
      },
    };
    return query;
  });
  return { tables, errors, queries, from, admin: { from } as unknown as SupabaseClient };
}

function notification(event: string): NotificationContentItem {
  const items: Record<string, Pick<NotificationContentItem, "entity_type" | "entity_id" | "recipient" | "payload" | "idempotency_key">> = {
    "bid.placed": { entity_type: "bid", entity_id: ids.ownBid, recipient: companyEmail, payload: { listing_id: ids.listing, amount_cents: 9999999 }, idempotency_key: `bid.placed:${ids.ownBid}` },
    "bid_round.vehicle_updated": { entity_type: "bid_round", entity_id: ids.round, recipient: companyEmail, payload: { listing_id: ids.listing, bid_round_id: ids.round, company_id: ids.company, revision_id: ids.revision }, idempotency_key: `bid_round.vehicle_updated:${ids.round}:${ids.revision}:${ids.company}` },
    "bid.outbid": { entity_type: "bid", entity_id: ids.newBid, recipient: companyEmail, payload: { listing_id: ids.listing, bid_round_id: ids.round }, idempotency_key: `bid.outbid:${ids.newBid}:${ids.company}` },
    "bid_round.outbid_digest": { entity_type: "bid_round", entity_id: ids.round, recipient: companyEmail, payload: { listing_id: ids.listing, bid_round_id: ids.round, company_id: ids.company, source_bid_id: ids.newBid, predecessor: "first" }, idempotency_key: `bid_round.outbid_digest:${ids.round}:${ids.company}:first` },
    "bid_round.ending_reminder": { entity_type: "bid_round", entity_id: ids.round, recipient: companyEmail, payload: { listing_id: ids.listing, bid_round_id: ids.round, company_id: ids.company }, idempotency_key: `bid_round.ending_reminder:${ids.round}:${ids.company}` },
    "bid_round.closed": { entity_type: "bid_round", entity_id: ids.round, recipient: sellerEmail, payload: { application_id: ids.application }, idempotency_key: `bid_round.closed:seller:${ids.round}` },
    "bid_round.restarted": { entity_type: "bid_round", entity_id: ids.round, recipient: sellerEmail, payload: { application_id: ids.application, bid_round_id: ids.round }, idempotency_key: `bid_round.restarted:seller:${ids.round}` },
    "bid_round.winner_reserved": { entity_type: "bid_round", entity_id: ids.round, recipient: companyEmail, payload: { listing_id: ids.listing, reservation_id: ids.reservation }, idempotency_key: `bid_round.winner_reserved:${ids.round}` },
    "bid_round.reservation_released": { entity_type: "winner_reservation", entity_id: ids.reservation, recipient: companyEmail, payload: { application_id: ids.application }, idempotency_key: `bid_round.reservation_released:${ids.reservation}` },
    "appointment.proposed": { entity_type: "appointment", entity_id: ids.appointment, recipient: sellerEmail, payload: { application_id: ids.application, proposal_id: ids.proposal }, idempotency_key: `appointment.proposed:${ids.proposal}` },
    "appointment.seller_response": { entity_type: "appointment", entity_id: ids.appointment, recipient: companyEmail, payload: { application_id: ids.application }, idempotency_key: `appointment.seller_response:${ids.proposal}` },
    "inspection.recorded": { entity_type: "inspection", entity_id: ids.inspection, recipient: sellerEmail, payload: { application_id: ids.application }, idempotency_key: `inspection.recorded:${ids.inspection}` },
    "price_adjustment.seller_response": { entity_type: "price_adjustment_proposal", entity_id: ids.adjustment, recipient: companyEmail, payload: { application_id: ids.application }, idempotency_key: `price_adjustment.seller_response:${ids.adjustment}:accepted` },
    "sale_agreement.seller_response": { entity_type: "sale_agreement", entity_id: ids.agreement, recipient: companyEmail, payload: { application_id: ids.application }, idempotency_key: `sale_agreement.seller_response:${ids.agreement}:confirmed` },
    "sale_agreement.dealer_response": { entity_type: "sale_agreement", entity_id: ids.agreement, recipient: sellerEmail, payload: { application_id: ids.application }, idempotency_key: `sale_agreement.dealer_response:${ids.agreement}:confirmed` },
    "complaint.received": { entity_type: "complaint", entity_id: ids.complaint, recipient: sellerEmail, payload: { reference: "IGNORED-UNTRUSTED-REFERENCE" }, idempotency_key: `complaint.received:${ids.complaint}` },
    "complaint.updated": { entity_type: "complaint", entity_id: ids.complaint, recipient: companyEmail, payload: {}, idempotency_key: `complaint.message:${ids.message}:buyer` },
    "company.status_changed": { entity_type: "company", entity_id: ids.company, recipient: companyEmail, payload: { company_id: ids.company, status: "approved", previous_status: "pending", changed_at: "2026-11-29T11:00:00.123456+00:00", status_version: statusVersion }, idempotency_key: `company.status_changed:${ids.company}:approved:${statusVersion}` },
  };
  return { event_type: event, ...items[event] };
}
function prepare(test: ReturnType<typeof fixture>, event: string) {
  if (["bid_round.closed", "bid_round.winner_reserved"].includes(event)) Object.assign(test.tables.bid_rounds[0], { status: "closed", outcome_status: "closed_with_winner" });
  if (event === "bid_round.winner_reserved") test.tables.bid_rounds[0].highest_bid_id = ids.ownBid;
  if (event === "bid_round.reservation_released") test.tables.winner_reservations[0].status = "released";
  if (event === "appointment.seller_response") Object.assign(test.tables.appointments[0], { status: "confirmed", seller_responded_at: "2026-11-29T11:02:00Z" });
}

describe("inhoud en actuele ontvanger van transactionele meldingen", () => {
  let test: ReturnType<typeof fixture>;
  beforeEach(() => {
    test = fixture();
    vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2026-11-29T12:00:00Z"));
  });
  afterEach(() => vi.useRealTimers());

  it.each([
    ["bid_round.vehicle_updated", `/dealer/aanbod/${ids.listing}`, "Voertuiggegevens"],
    ["bid.placed", "/dealer/biedingen", "Je bod van"], ["bid.outbid", `/dealer/aanbod/${ids.listing}`, "Je bent overboden"],
    ["bid_round.closed", "/contact", "De biedronde voor je auto is afgerond"],
    ["bid_round.restarted", "/contact", "opnieuw gestart"],
    ["bid_round.winner_reserved", "/dealer/gewonnen", "Gefeliciteerd, je hebt de veiling gewonnen!"],
    ["bid_round.reservation_released", "/dealer/gewonnen", "reservering is vervallen"],
    ["appointment.proposed", "/contact", "afspraakvoorstel"],
    ["appointment.seller_response", "/dealer/gewonnen", "gereageerd op de afspraak"],
    ["inspection.recorded", "/contact", "inspectie"],
    ["price_adjustment.seller_response", "/dealer/gewonnen", "prijsvoorstel"],
    ["sale_agreement.seller_response", "/dealer/gewonnen", "koopafhandeling"],
    ["sale_agreement.dealer_response", "/contact", "koopafhandeling"],
    ["complaint.received", "/contact", "klachtendossier is ontvangen"],
    ["complaint.updated", "/dealer/klachten", "klachtendossier is bijgewerkt"],
    ["company.status_changed", "/dealer", "dealeraccount is goedgekeurd"],
  ])("bouwt %s met de juiste onderwerptekst en het juiste portaal", async (event, path, title) => {
    prepare(test, event);
    const result = await loadNotificationContent(test.admin, notification(event));
    expect(result.subject).toContain(title);
    expect(result.html).toContain(`href="https://autos.example.test${path}"`);
    expect(result.text).toContain(`https://autos.example.test${path}`);
    expect(result.html).toContain('src="https://autos.example.test/tkua-logo.png"');
    for (const secret of ["PRIVATE-", "OTHER-GARAGE", "IGNORED-UNTRUSTED", sellerEmail, "company_id", "maximum_cents"]) expect(JSON.stringify(result)).not.toContain(secret);
  });

  it.each(Object.keys({ "bid.placed": 1, "bid.outbid": 1, "bid_round.closed": 1, "bid_round.restarted": 1, "bid_round.winner_reserved": 1, "bid_round.reservation_released": 1, "appointment.proposed": 1, "appointment.seller_response": 1, "inspection.recorded": 1, "price_adjustment.seller_response": 1, "sale_agreement.seller_response": 1, "sale_agreement.dealer_response": 1, "complaint.received": 1, "complaint.updated": 1 }))(
    "weigert een gewijzigde of vreemde ontvanger voor %s", async event => {
      prepare(test, event);
      await expect(loadNotificationContent(test.admin, { ...notification(event), recipient: "stranger@example.test" })).rejects.toThrow(/^notification_not_eligible$/);
    },
  );

  it.each([
    { event_type: "payment.status_changed", payload: {} },
    { payload: { environment: "test" } },
  ])("verstuurt geen historische simulatiemelding: %j", async patch => {
    await expect(loadNotificationContent(test.admin, { ...notification("bid.placed"), ...patch })).rejects.toThrow(/^notification_test_disabled$/);
    expect(test.from).not.toHaveBeenCalled();
  });
  it("weigert onbekende gebeurtenissen zonder een generieke mail te verzinnen", async () => {
    await expect(loadNotificationContent(test.admin, { ...notification("bid.placed"), event_type: "auction.outcome" })).rejects.toThrow(/^notification_unsupported$/);
    expect(test.from).not.toHaveBeenCalled();
  });
  it.each([{ entity_type: "application" }, { entity_id: "not-a-uuid" }, { payload: null }, { recipient: "bad" }])("weigert ongeldige meldingsvorm vóór queries: %j", async patch => {
    await expect(loadNotificationContent(test.admin, { ...notification("bid.placed"), ...patch })).rejects.toThrow(/^notification_invalid$/);
    expect(test.from).not.toHaveBeenCalled();
  });
  it("gebruikt voor het bod het databasebedrag en houdt automatische biedingen zonder bid_id/deadline bruikbaar", async () => {
    const result = await loadNotificationContent(test.admin, notification("bid.placed"));
    expect(result.subject).toContain("12.345,00"); expect(result.subject).not.toContain("99.999,99");
    expect(result.text).not.toContain("besloten bod"); expect(result.html).not.toContain("besloten bod");
  });
  it("vermeldt voertuig, actueel hoogste bod, resterende looptijd, eindtijd en een directe biedlink", async () => {
    const result = await loadNotificationContent(test.admin, notification("bid.outbid"));
    for (const body of [result.html, result.text]) {
      expect(body).toContain("Volkswagen Fox (TEST01)");
      expect(body).toContain("13.000,00");
      expect(body).toContain("Resterende looptijd: 23 uur");
      expect(body).toContain("30 nov 2026");
      expect(body).toContain("12:00");
      expect(body).toContain("momentopname");
      expect(body).toContain(`https://autos.example.test/dealer/aanbod/${ids.listing}`);
      expect(body).not.toContain("OTHER-GARAGE");
      expect(body).not.toContain("PRIVATE-VEHICLE-DATA");
    }
    expect(result.html).toContain("Bekijk veiling en bied opnieuw");
  });
  it("gebruikt de nieuwste databasebieding in plaats van een verouderd bedrag uit de wachtrij", async () => {
    test.tables.bids.push({ id: ids.other, bid_round_id: ids.round, company_id: ids.competitor, amount_cents: 1450000 });
    test.tables.bid_rounds[0].highest_bid_id = ids.other;
    const item = notification("bid.outbid");
    const result = await loadNotificationContent(test.admin, { ...item, payload: { ...(item.payload as object), amount_cents: 9999999 } });
    expect(result.text).toContain("14.500,00");
    expect(result.text).not.toContain("13.000,00");
    expect(result.text).not.toContain("99.999,99");
  });
  it.each([
    ["2026-11-30T09:32:00Z", "1 uur en 28 minuten"],
    ["2026-11-30T10:59:00Z", "1 minuut"],
    ["2026-11-30T10:59:30Z", "Minder dan 1 minuut"],
  ])("berekent de resterende tijd op het moment van opstellen: %s", async (at, expected) => {
    vi.setSystemTime(new Date(at));
    expect((await loadNotificationContent(test.admin, notification("bid.outbid"))).text).toContain(`Resterende looptijd: ${expected}`);
  });
  it("onderdrukt een overbodenmelding als het bedrijf intussen weer het hoogste bod heeft", async () => {
    test.tables.bids.push({ id: ids.other, bid_round_id: ids.round, company_id: ids.company, amount_cents: 1500000 });
    test.tables.bid_rounds[0].highest_bid_id = ids.other;
    await expect(loadNotificationContent(test.admin, notification("bid.outbid"))).rejects.toThrow(/^notification_not_eligible$/);
  });
  it("verstuurt geen oude overbodenmelding als de deadline tijdens het ophalen van de gegevens verstrijkt", async () => {
    vi.setSystemTime(new Date("2026-11-30T10:59:59Z"));
    const from = test.from.getMockImplementation()!;
    test.from.mockImplementation(table => {
      if (table === "vehicle_revisions") vi.setSystemTime(new Date("2026-11-30T11:00:00Z"));
      return from(table);
    });
    await expect(loadNotificationContent(test.admin, notification("bid.outbid"))).rejects.toThrow(/^notification_not_eligible$/);
  });
  it("bevestigt een eigen opgeslagen bod ook na afloop zonder een actuele biedmogelijkheid te beloven", async () => {
    Object.assign(test.tables.bid_rounds[0], { status: "closed", outcome_status: "closed_with_winner" });
    test.tables.applications[0].sold_at = "2026-11-29T11:50:00Z";
    expect((await loadNotificationContent(test.admin, notification("bid.placed"))).text).toContain("goed ontvangen");
  });
  it.each<[string, string, unknown]>([
    ["companies", "status", "blocked"], ["companies", "status", "pending"],
    ["applications", "archived_at", "2026-11-29T11:00:00Z"], ["applications", "sold_at", "2026-11-29T11:00:00Z"],
    ["listings", "status", "withdrawn"], ["bid_rounds", "status", "closed"],
    ["bid_rounds", "starts_at", "2026-11-30T11:00:00Z"], ["bid_rounds", "ends_at", "2026-11-29T12:00:00Z"],
    ["bid_rounds", "highest_bid_id", ids.ownBid],
  ])("onderdrukt een verouderde overbodenmelding bij %s.%s", async (table, field, value) => {
    test.tables[table][0][field] = value;
    await expect(loadNotificationContent(test.admin, notification("bid.outbid"))).rejects.toThrow(/^notification_not_eligible$/);
  });
  it("weigert een overbodenmelding voor een bedrijf zonder eerder bod in dezelfde ronde", async () => {
    test.tables.bids = test.tables.bids.filter(row => row.id !== ids.ownBid);
    await expect(loadNotificationContent(test.admin, notification("bid.outbid"))).rejects.toThrow(/^notification_not_eligible$/);
  });
  it("onderdrukt een oude ronde als al een nieuwere ronde bestaat", async () => {
    test.tables.bid_rounds.push({ ...test.tables.bid_rounds[0], id: ids.other, created_at: "2026-11-29T11:30:00Z" });
    await expect(loadNotificationContent(test.admin, notification("bid_round.restarted"))).rejects.toThrow(/^notification_not_eligible$/);
  });
  it.each([
    { proposal: { status: "superseded" } }, { appointment: { status: "confirmed" } },
    { appointment: { response_due_at: "2026-11-29T12:00:00Z" } }, { proposal: { appointment_id: ids.other } },
  ])("onderdrukt een ingetrokken of afgelopen afspraakvoorstel: %j", async patch => {
    Object.assign(test.tables.appointments[0], patch.appointment);
    Object.assign(test.tables.appointment_proposals[0], patch.proposal);
    await expect(loadNotificationContent(test.admin, notification("appointment.proposed"))).rejects.toThrow(/^notification_not_eligible$/);
  });
  it("bundelt eerdere bieders en stopt digestmeldingen in de laatste tien minuten", async () => {
    const result = await loadNotificationContent(test.admin, notification("bid_round.outbid_digest"));
    expect(result.subject).toBe("Nieuw hoogste bod op jouw veiling");
    expect(result.text).toContain("13.000,00");
    vi.setSystemTime(new Date("2026-11-30T10:50:00Z"));
    await expect(loadNotificationContent(test.admin, notification("bid_round.outbid_digest"))).rejects.toThrow("notification_not_eligible");
    expect((await loadNotificationContent(test.admin, notification("bid.outbid"))).subject).toBe("Je bent overboden");
  });
  it("stuurt een laatste herinnering alleen in de laatste vijf minuten en niet na afloop", async () => {
    const item = notification("bid_round.ending_reminder");
    vi.setSystemTime(new Date("2026-11-30T10:54:59Z"));
    await expect(loadNotificationContent(test.admin, item)).rejects.toThrow("notification_not_eligible");
    vi.setSystemTime(new Date("2026-11-30T10:55:00Z"));
    const result = await loadNotificationContent(test.admin, item);
    expect(result.subject).toContain("Laatste kans");
    expect(result.text).toContain("Resterende looptijd: 5 minuten");
    expect(result.text).toContain("13.000,00");
    vi.setSystemTime(new Date("2026-11-30T11:00:00Z"));
    await expect(loadNotificationContent(test.admin, item)).rejects.toThrow("notification_not_eligible");
  });
  it.each(["bid_round.outbid_digest", "bid_round.ending_reminder"])("weigert %s voor hoogste bieder, niet-deelnemers en verkeerde ontvangers", async event => {
    if (event.endsWith("ending_reminder")) vi.setSystemTime(new Date("2026-11-30T10:56:00Z"));
    const item = notification(event);
    await expect(loadNotificationContent(test.admin, { ...item, recipient: "foreign@example.test" })).rejects.toThrow("notification_not_eligible");
    test.tables.bid_rounds[0].highest_bid_id = ids.ownBid;
    await expect(loadNotificationContent(test.admin, item)).rejects.toThrow("notification_not_eligible");
    test.tables.bid_rounds[0].highest_bid_id = ids.newBid;
    test.tables.bids = test.tables.bids.filter(row => row.id !== ids.ownBid);
    await expect(loadNotificationContent(test.admin, item)).rejects.toThrow("notification_not_eligible");
  });
  it("feliciteert uitsluitend de vastgelegde winnaar met het bevroren bedrag en geen automatische koop", async () => {
    prepare(test, "bid_round.winner_reserved");
    const item = notification("bid_round.winner_reserved");
    const result = await loadNotificationContent(test.admin, item);
    expect(result.subject).toContain("Gefeliciteerd");
    expect(result.text).toContain("Volkswagen Fox (TEST01)");
    expect(result.text).toContain("12.345,00");
    expect(result.text).toContain("nog geen definitieve koopovereenkomst");
    expect(result.html).toContain("Bekijk je gewonnen dossier");
    test.tables.winner_reservations[0].amount_cents = 1;
    await expect(loadNotificationContent(test.admin, item)).rejects.toThrow("notification_not_eligible");
  });
  it("onderdrukt een vrijgegeven winnaarreservering", async () => {
    prepare(test, "bid_round.winner_reserved"); test.tables.winner_reservations[0].status = "released";
    await expect(loadNotificationContent(test.admin, notification("bid_round.winner_reserved"))).rejects.toThrow(/^notification_not_eligible$/);
  });
  it("houdt klachtmeldingen bereikbaar na verkoop en kiest voor een dealeraangifte het dealerklachtenportaal", async () => {
    Object.assign(test.tables.applications[0], { sold_at: "2026-11-29T11:00:00Z", archived_at: "2026-11-29T11:30:00Z" });
    Object.assign(test.tables.complaints[0], { complainant_kind: "dealer", complainant_company_id: ids.company });
    const result = await loadNotificationContent(test.admin, { ...notification("complaint.received"), recipient: companyEmail });
    expect(result.text).toContain("https://autos.example.test/dealer/klachten");
  });
  it.each(["2026-11-29T11:50:00.123456+00", "2026-11-29T12:50:00+01:00"])("accepteert de werkelijke SQL-klachtstatussleutel met tijdstempel %s", async timestamp => {
    const result = await loadNotificationContent(test.admin, { ...notification("complaint.updated"), recipient: sellerEmail, idempotency_key: `complaint.status:${ids.complaint}:${timestamp}:seller` });
    expect(result.text).toContain("/contact");
  });
  it("weigert een klachtbericht uit een ander dossier", async () => {
    test.tables.complaint_messages[0].complaint_id = ids.other;
    await expect(loadNotificationContent(test.admin, notification("complaint.updated"))).rejects.toThrow(/^notification_not_eligible$/);
  });
  it.each([{ payload: { listing_id: ids.other } }, { idempotency_key: `bid.placed:${ids.other}` }])("weigert inconsistente bodgegevens: %j", async patch => {
    await expect(loadNotificationContent(test.admin, { ...notification("bid.placed"), ...patch })).rejects.toThrow(/^notification_invalid$/);
  });
  it("geeft database- en SDK-fouten uitsluitend als vaste foutcode terug", async () => {
    test.errors.add("bids");
    await expect(loadNotificationContent(test.admin, notification("bid.placed"))).rejects.toThrow(/^notification_data_unavailable$/);
    test.from.mockImplementation(() => { throw new Error("PRIVATE-SDK-ERROR"); });
    await expect(loadNotificationContent(test.admin, notification("bid.placed"))).rejects.toThrow(/^notification_data_unavailable$/);
  });

  it.each(["pending", "approved"])("stuurt een veilige blokkade-/weigeringsmail vanaf de vorige status %s", async previous => {
    test.tables.companies[0].status = "blocked";
    const item = notification("company.status_changed");
    const result = await loadNotificationContent(test.admin, { ...item, payload: { ...(item.payload as object), status: "blocked", previous_status: previous }, idempotency_key: `company.status_changed:${ids.company}:blocked:${statusVersion}` });
    expect(result.subject).toContain(previous === "pending" ? "geweigerd" : "geblokkeerd");
    expect(result.text).toContain("https://autos.example.test/dealer/geblokkeerd");
    expect(result.text).not.toContain("Je kunt nu inloggen");
    expect(test.queries).toEqual(["companies"]);
  });
  it.each(["pending", "blocked"])("onderdrukt een goedkeuringsmail als de actuele status %s is", async status => {
    test.tables.companies[0].status = status;
    await expect(loadNotificationContent(test.admin, notification("company.status_changed"))).rejects.toThrow(/^notification_not_eligible$/);
  });
  it("onderdrukt een oude goedkeuring na blokkeren en opnieuw goedkeuren, ook met dezelfde updated_at", async () => {
    test.tables.companies[0].status_email_version = ids.other;
    await expect(loadNotificationContent(test.admin, notification("company.status_changed"))).rejects.toThrow(/^notification_not_eligible$/);
  });
  it.each(["herhaald goedkeuren", "contactgegevens wijzigen", "platformaffiliatie wijzigen"])("behoudt de geldige beslissing na %s met een latere updated_at", async () => {
    test.tables.companies[0].updated_at = "2026-11-29T11:30:00.123456+00:00";
    const result = await loadNotificationContent(test.admin, notification("company.status_changed"));
    expect(result.subject).toBe("Je dealeraccount is goedgekeurd");
  });
  it("onderdrukt een beslissing naar een niet meer gekoppeld e-mailadres", async () => {
    test.tables.companies[0].email = "changed@example.test";
    await expect(loadNotificationContent(test.admin, notification("company.status_changed"))).rejects.toThrow(/^notification_not_eligible$/);
  });
  it.each([
    { company_id: ids.other }, { status: "pending" }, { previous_status: "approved" }, { changed_at: "bad-date" }, { status_version: "bad-version" },
  ])("weigert een inconsistente bedrijfsbeslissing: %j", async patch => {
    const item = notification("company.status_changed");
    await expect(loadNotificationContent(test.admin, { ...item, payload: { ...(item.payload as object), ...patch } })).rejects.toThrow(/^notification_invalid$/);
    expect(test.from).not.toHaveBeenCalled();
  });
  it("weigert een sleutel van een andere beslissing", async () => {
    await expect(loadNotificationContent(test.admin, { ...notification("company.status_changed"), idempotency_key: `company.status_changed:${ids.other}:approved:${statusVersion}` })).rejects.toThrow(/^notification_invalid$/);
    expect(test.from).not.toHaveBeenCalled();
  });
});
