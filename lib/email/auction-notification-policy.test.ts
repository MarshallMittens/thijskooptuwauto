import type { SupabaseClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { assertCanonicalOutbidLoss, bundleParticipantOutbid, enqueueEndingReminders } from "./auction-notification-policy";
import { testNotification } from "./notification-test-database";

const id = (n: number) => `10000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const round = id(1), listing = id(2), company = id(3), anotherCompany = id(4), outsider = id(5), bid = id(6);
const cutoff = "2026-12-01T10:00:00.000Z";
const at = "2026-12-01T12:00:00.000Z";
type Row = Record<string, unknown>;
function original(n: number, fanout = true, overrides: Partial<ReturnType<typeof testNotification>> = {}) {
  const bidId = id(100 + n);
  return testNotification(n, {
    event_type: "bid.outbid", entity_type: "bid", entity_id: bidId, recipient: "dealer@example.test",
    payload: { bid_round_id: round, listing_id: listing, ...(fanout ? { participant_fanout: true } : {}) },
    idempotency_key: `bid.outbid:${bidId}:${company}`, created_at: at, ...overrides,
  });
}
function database(outbox: Row[] = []) {
  const tables: Record<string, Row[]> = {
    notification_outbox: structuredClone(outbox),
    bid_rounds: [],
    companies: [],
    bids: [],
  };
  const writes: Row[] = [];
  const from = vi.fn((table: string) => {
    const filters: ((row: Row) => boolean)[] = [];
    const orders: { column: string; ascending: boolean }[] = [];
    let max = Infinity;
    let single = false;
    const value = (row: Row, column: string): unknown => {
      if (column === "bids.bid_round_id") return row.id;
      const [base, key] = column.split("->>");
      return key ? (row[base] as Row | undefined)?.[key] : row[column];
    };
    const query = {
      select() { return query; },
      eq(column: string, expected: unknown) {
        filters.push(row => column === "bids.bid_round_id" ? tables.bids.some(bid => bid.company_id === row.id && bid.bid_round_id === expected) : value(row, column) === expected);
        return query;
      },
      is(column: string, expected: null) { filters.push(row => (value(row, column) ?? null) === expected); return query; },
      like(column: string, pattern: string) {
        const [prefix, suffix] = pattern.split("%");
        filters.push(row => String(value(row, column)).startsWith(prefix) && String(value(row, column)).endsWith(suffix));
        return query;
      },
      gt(column: string, expected: string) { filters.push(row => String(value(row, column)) > expected); return query; },
      gte(column: string, expected: string) { filters.push(row => String(value(row, column)) >= expected); return query; },
      lte(column: string, expected: string) { filters.push(row => String(value(row, column)) <= expected); return query; },
      order(column: string, options: { ascending: boolean }) { orders.push({ column, ...options }); return query; },
      limit(size: number) { max = size; return query; },
      maybeSingle() { single = true; return query; },
      async upsert(input: Row | Row[], options: { onConflict: string; ignoreDuplicates: boolean }) {
        expect(options).toMatchObject({ onConflict: "idempotency_key", ignoreDuplicates: true });
        for (const row of Array.isArray(input) ? input : [input]) {
          writes.push(structuredClone(row));
          if (!tables[table].some(existing => existing.idempotency_key === row.idempotency_key)) {
            tables[table].push({ id: id(1000 + tables[table].length), created_at: new Date().toISOString(), status: "pending", attempt_count: 0, last_attempt_at: null, sent_at: null, ...structuredClone(row) });
          }
        }
        return { error: null };
      },
      then<T = { data: unknown; error: null }, U = never>(fulfilled?: ((result: { data: unknown; error: null }) => T | PromiseLike<T>) | null, rejected?: ((reason: unknown) => U | PromiseLike<U>) | null): Promise<T | U> {
        return Promise.resolve().then(() => {
          const rows = tables[table].filter(row => filters.every(filter => filter(row))).sort((a, b) => {
            for (const { column, ascending } of orders) {
              const compare = String(a[column]).localeCompare(String(b[column]));
              if (compare) return ascending ? compare : -compare;
            }
            return 0;
          }).slice(0, max);
          return { data: structuredClone(single ? rows[0] ?? null : rows), error: null };
        }).then(fulfilled, rejected);
      },
    };
    return query;
  });
  return { admin: { from } as unknown as SupabaseClient, tables, writes, from, digests: () => tables.notification_outbox.filter(row => row.event_type === "bid_round.outbid_digest"), reminders: () => tables.notification_outbox.filter(row => row.event_type === "bid_round.ending_reminder") };
}
describe("anti-spam auction notification policy", () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date(at)); });
  afterEach(() => vi.useRealTimers());

  it("keeps one direct loss per committed automatic-bid transaction, but allows a later new loss", async () => {
    const first = original(1, false), second = original(2, false), later = original(3, false, { created_at: "2026-12-01T12:01:00.000Z" });
    const db = database([first, second, later]);
    await expect(assertCanonicalOutbidLoss(db.admin, first)).resolves.toBeUndefined();
    await expect(assertCanonicalOutbidLoss(db.admin, second)).rejects.toThrow("notification_duplicate_loss");
    await expect(assertCanonicalOutbidLoss(db.admin, later)).resolves.toBeUndefined();
  });
  it("does not create an additional digest when a company already has a direct loss in that transaction", async () => {
    const direct = original(1, false), fanout = original(2);
    const db = database([direct, fanout]);
    await bundleParticipantOutbid(db.admin, fanout);
    expect(db.digests()).toHaveLength(0);
  });
  it("converges on one pending digest when two workers handle several fanout events together", async () => {
    const first = original(1), second = original(2);
    const db = database([first, second]);
    await Promise.all([bundleParticipantOutbid(db.admin, first), bundleParticipantOutbid(db.admin, second)]);
    expect(db.digests()).toHaveLength(1);
    expect(db.digests()[0]).toMatchObject({ idempotency_key: `bid_round.outbid_digest:${round}:${company}:first`, next_attempt_at: "2026-12-01T12:10:00.000Z" });
    expect(db.writes.every(row => row.idempotency_key === db.digests()[0].idempotency_key)).toBe(true);
    vi.setSystemTime(new Date("2026-12-01T12:04:00.000Z"));
    await bundleParticipantOutbid(db.admin, original(3, true, { created_at: "2026-12-01T12:04:00.000Z" }));
    expect(db.digests()).toHaveLength(1);
  });
  it("does not resend old fanout events, and schedules the next digest at least ten minutes after the last send", async () => {
    const first = original(1);
    const db = database([first]);
    await bundleParticipantOutbid(db.admin, first);
    Object.assign(db.digests()[0], { status: "sent", sent_at: "2026-12-01T12:12:00.000Z", last_attempt_at: "2026-12-01T12:11:59.000Z" });
    vi.setSystemTime(new Date("2026-12-01T12:13:00.000Z"));
    await bundleParticipantOutbid(db.admin, first);
    expect(db.digests()).toHaveLength(1);
    const later = original(2, true, { created_at: "2026-12-01T12:13:00.000Z" });
    await Promise.all([bundleParticipantOutbid(db.admin, later), bundleParticipantOutbid(db.admin, later)]);
    expect(db.digests()).toHaveLength(2);
    expect(db.digests()[1]).toMatchObject({ next_attempt_at: "2026-12-01T12:23:00.000Z" });
  });
  it("does not enqueue using a forged or malformed event scope", async () => {
    const db = database();
    await expect(bundleParticipantOutbid(db.admin, original(1, true, { idempotency_key: "not-an-outbid-key" }))).rejects.toThrow("notification_invalid");
    expect(db.writes).toHaveLength(0);
  });
  it("plans a single final reminder per approved participating company across overlapping runs", async () => {
    const db = database();
    db.tables.bid_rounds.push(
      { id: round, listing_id: listing, status: "active", outcome_status: "pending", starts_at: "2026-12-01T11:00:00.000Z", ends_at: "2026-12-01T12:08:00.000Z" },
      { id: id(12), listing_id: listing, status: "closed", outcome_status: "closed_with_winner", starts_at: "2026-12-01T11:00:00.000Z", ends_at: "2026-12-01T12:08:00.000Z" },
      { id: id(13), listing_id: listing, status: "active", outcome_status: "pending", starts_at: "2026-12-01T11:00:00.000Z", ends_at: "2026-12-01T12:20:00.000Z" },
      { id: id(14), listing_id: listing, status: "active", outcome_status: "pending", starts_at: "2026-12-01T09:00:00.000Z", ends_at: "2026-12-01T12:08:00.000Z" },
    );
    db.tables.companies.push(
      { id: company, email: "dealer@example.test", status: "approved" },
      { id: anotherCompany, email: "second@example.test", status: "approved" },
      { id: outsider, email: "outsider@example.test", status: "approved" },
      { id: id(10), email: "blocked@example.test", status: "blocked" },
    );
    db.tables.bids.push({ id: bid, bid_round_id: round, company_id: company }, { id: id(7), bid_round_id: round, company_id: company },
      { id: id(8), bid_round_id: round, company_id: anotherCompany }, { id: id(9), bid_round_id: round, company_id: id(10) });
    await Promise.all([enqueueEndingReminders(db.admin, cutoff), enqueueEndingReminders(db.admin, cutoff)]);
    expect(db.reminders()).toHaveLength(2);
    expect(db.reminders().map(row => row.recipient)).toEqual(["dealer@example.test", "second@example.test"]);
    expect(db.reminders().every(row => row.next_attempt_at === "2026-12-01T12:03:00.000Z")).toBe(true);
    expect(db.reminders().every(row => row.entity_id === round)).toBe(true);
  });
});
