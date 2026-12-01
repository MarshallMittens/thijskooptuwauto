import type { SupabaseClient } from "@supabase/supabase-js";
import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/config/app-url", () => ({ getAppUrl: () => "https://autos.example.test" }));
import { enqueueInternalWinnerNotification, INTERNAL_WINNER_EVENT, INTERNAL_WINNER_RECIPIENT, loadInternalWinnerEmail } from "./internal-winner";

const id = (n: number) => `10000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const round = id(1), listing = id(2), reservation = id(3), bid = id(4), company = id(5), app = id(6), revision = id(7), vehicle = id(8), seller = id(9);
const source = { event_type: "bid_round.winner_reserved", entity_type: "bid_round", entity_id: round, recipient: "buyer@example.test", payload: { listing_id: listing, reservation_id: reservation, amount_cents: 1 }, idempotency_key: `bid_round.winner_reserved:${round}` };
const item = { ...source, event_type: INTERNAL_WINNER_EVENT, recipient: INTERNAL_WINNER_RECIPIENT,
  idempotency_key: `${INTERNAL_WINNER_EVENT}:${round}:${createHash("md5").update(INTERNAL_WINNER_RECIPIENT).digest("hex")}` };
type Row = Record<string, unknown>;
function fixture() {
  const tables: Record<string, Row[]> = {
    application_alert_recipients: [{ email: INTERNAL_WINNER_RECIPIENT, enabled: true }, { email: "other@example.test", enabled: true }],
    bid_rounds: [{ id: round, listing_id: listing, status: "closed", outcome_status: "closed_with_winner", highest_bid_id: bid, ends_at: "2026-12-01T10:00:00Z", closed_at: "2026-12-01T10:00:01Z", created_at: "2026-11-30T10:00:00Z" }],
    winner_reservations: [{ id: reservation, bid_round_id: round, bid_id: bid, company_id: company, status: "reserved", amount_cents: 325000, reserved_at: "2026-12-01T10:00:01Z" }],
    bids: [{ id: bid, bid_round_id: round, company_id: company, amount_cents: 325000 }],
    listings: [{ id: listing, application_id: app, vehicle_revision_id: revision, status: "published" }],
    applications: [{ id: app, vehicle_id: vehicle, seller_contact_id: seller, public_reference: "abcdefabcdefabcdefabcdef", archived_at: null, sold_at: null }],
    vehicle_revisions: [{ id: revision, vehicle_id: vehicle, snapshot: { vehicle: { registration: "12AB34", make: "Volkswagen", model: "Fox", variant: "1.2", year: 2008, fuelType: "Benzine", color: "Grijs", vehicleType: "Personenauto" }, condition: { mileageKm: 125000, keyCount: 2, damageDescription: "Kras bumper", maintenanceDescription: "Onderhouden", remarks: "Transport in overleg" }, private: "NOT-FOR-MAIL" } }],
    seller_contacts: [{ id: seller, full_name: "Test Verkoper", email: "seller@example.test", phone: "0612345678", postal_code: "1234AB", private: "NOT-FOR-MAIL" }],
    companies: [{ id: company, legal_name: "Test Garage BV", trade_name: "Test Garage", kvk_number: "12345678", contact_name: "Test Koper", email: "buyer@example.test", phone: "0687654321", street: "Testweg", house_number: "1", postal_code: "1234CD", city: "Testdam", status: "approved" }],
    notification_outbox: [],
  };
  const errors = new Set<string>();
  const writes: Row[] = [];
  const from = vi.fn((table: string) => {
    const filters: ((row: Row) => boolean)[] = [];
    const orders: [string, boolean][] = [];
    let limit = Infinity;
    const q = {
      select() { return q; },
      eq(key: string, value: unknown) { filters.push(row => row[key] === value); return q; },
      neq(key: string, value: unknown) { filters.push(row => row[key] !== value); return q; },
      order(key: string, options: { ascending: boolean }) { orders.push([key, options.ascending]); return q; },
      limit(size: number) { limit = size; return q; },
      async maybeSingle() {
        if (errors.has(table)) return { data: null, error: { message: "PRIVATE-ERROR" } };
        const rows = [...(tables[table] ?? [])].filter(row => filters.every(filter => filter(row))).sort((a,b) => {
          for (const [key, ascending] of orders) { const result = String(a[key]).localeCompare(String(b[key])); if (result) return ascending ? result : -result; }
          return 0;
        }).slice(0, limit);
        return { data: structuredClone(rows[0] ?? null), error: null };
      },
      async upsert(row: Row, options: { onConflict: string; ignoreDuplicates: boolean }) {
        expect(options).toMatchObject({ onConflict: "idempotency_key", ignoreDuplicates: true });
        if (errors.has(table)) return { error: { message: "PRIVATE-ERROR" } };
        writes.push(structuredClone(row));
        if (!tables[table].some(existing => existing.idempotency_key === row.idempotency_key)) tables[table].push(structuredClone(row));
        return { error: null };
      },
    };
    return q;
  });
  return { admin: { from } as unknown as SupabaseClient, from, tables, writes, errors };
}

describe("private internal winner handoff", () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2026-12-01T10:01:00Z")); });
  afterEach(() => vi.useRealTimers());

  it("creates one separate durable notification for the chosen business mailbox, even on overlapping attempts", async () => {
    const f = fixture();
    await Promise.all([enqueueInternalWinnerNotification(f.admin, source), enqueueInternalWinnerNotification(f.admin, source)]);
    expect(f.tables.notification_outbox).toEqual([{ event_type: INTERNAL_WINNER_EVENT, entity_type: "bid_round", entity_id: round,
      recipient: INTERNAL_WINNER_RECIPIENT, payload: { listing_id: listing, reservation_id: reservation }, idempotency_key: item.idempotency_key }]);
    expect(JSON.stringify(f.writes)).not.toContain("buyer@example.test");
    expect(JSON.stringify(f.writes)).not.toContain("seller@example.test");
  });
  it("rejects a malformed source before accessing the outbox", async () => {
    const f = fixture();
    await expect(enqueueInternalWinnerNotification(f.admin, { ...source, idempotency_key: "wrong" })).rejects.toThrow("notification_invalid");
    expect(f.from).not.toHaveBeenCalled();
  });
  it("keeps an internal enqueue failure retryable without exposing a provider message", async () => {
    const f = fixture(); f.errors.add("notification_outbox");
    await expect(enqueueInternalWinnerNotification(f.admin, source)).rejects.toThrow("notification_internal_winner_enqueue_failed");
    expect(f.tables.notification_outbox).toHaveLength(0);
  });
  it("contains the stored winning amount, published vehicle, both contacts, and only the authorized dossier link", async () => {
    const f = fixture();
    const mail = await loadInternalWinnerEmail(f.admin, item);
    expect(mail.subject).toBe("Auto gewonnen: Volkswagen Fox – 12-AB-34");
    for (const body of [mail.html, mail.text]) {
      for (const value of ["3.250,00", "125.000 km", "12-AB-34", "Test Garage BV", "Test Koper", "Test Verkoper", "buyer@example.test", "seller@example.test", "0612345678", "0687654321", "12345678", "Transport in overleg", "Kras bumper", "geen definitieve koop", `https://autos.example.test/beheer/aanvragen/${app}?tab=follow_up`]) expect(body).toContain(value);
      expect(body).not.toContain("NOT-FOR-MAIL");
      expect(body).not.toContain("other@example.test");
    }
    expect(f.from.mock.calls.filter(([table]) => table === "application_alert_recipients")).toHaveLength(2);
  });
  it.each(["buyer@example.test", "other@example.test"])("refuses even a configured but unrelated recipient before private reads: %s", async recipient => {
    const f = fixture();
    await expect(loadInternalWinnerEmail(f.admin, { ...item, recipient })).rejects.toThrow("notification_invalid");
    expect(f.from).not.toHaveBeenCalled();
  });
  it("refuses a disabled mailbox before reading any vehicle or contact data", async () => {
    const f = fixture(); f.tables.application_alert_recipients[0].enabled = false;
    await expect(loadInternalWinnerEmail(f.admin, item)).rejects.toThrow("notification_not_eligible");
    expect(f.from.mock.calls).toEqual([["application_alert_recipients"]]);
  });
  it.each<[string, string, unknown]>([
    ["bid_rounds", "status", "active"],
    ["bid_rounds", "outcome_status", "closed_no_bids"],
    ["bid_rounds", "highest_bid_id", id(90)],
    ["winner_reservations", "status", "released"],
    ["winner_reservations", "bid_round_id", id(90)],
    ["winner_reservations", "amount_cents", 1],
    ["bids", "company_id", id(90)],
    ["listings", "status", "withdrawn"],
    ["applications", "archived_at", "2026-12-01T10:00:10Z"],
    ["applications", "sold_at", "2026-12-01T10:00:10Z"],
  ])("rejects a stale or mismatched winner: %s.%s", async (table, field, value) => {
    const f = fixture();
    f.tables[table][0][field] = value;
    await expect(loadInternalWinnerEmail(f.admin, item)).rejects.toThrow("notification_not_eligible");
    expect(f.from.mock.calls.some(([name]) => name === "seller_contacts")).toBe(false);
  });
  it("suppresses an older winning round after a restart", async () => {
    const f = fixture();
    f.tables.bid_rounds.push({ ...f.tables.bid_rounds[0], id: id(90), status: "active", created_at: "2026-12-01T10:00:30Z" });
    await expect(loadInternalWinnerEmail(f.admin, item)).rejects.toThrow("notification_not_eligible");
  });
  it("rechecks an authorization removed while private details were being read", async () => {
    const f = fixture();
    const from = f.from.getMockImplementation()!;
    f.from.mockImplementation(table => {
      if (table === "seller_contacts") f.tables.application_alert_recipients[0].enabled = false;
      return from(table);
    });
    await expect(loadInternalWinnerEmail(f.admin, item)).rejects.toThrow("notification_not_eligible");
  });
  it("escapes all rendered data and removes line breaks from the subject", async () => {
    const f = fixture();
    (f.tables.vehicle_revisions[0].snapshot as { vehicle: Row }).vehicle.make = "<script>\r\nMerk";
    f.tables.seller_contacts[0].full_name = "<img onerror=alert(1)>";
    const mail = await loadInternalWinnerEmail(f.admin, item);
    expect(mail.subject).not.toMatch(/[\r\n]/);
    expect(mail.html).toContain("&lt;script&gt;");
    expect(mail.html).toContain("&lt;img onerror=alert(1)&gt;");
    expect(mail.html).not.toContain("<img onerror");
  });
});
