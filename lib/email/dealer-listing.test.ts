import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ createAdminClient: vi.fn(), deliver: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: mocks.createAdminClient }));
vi.mock("@/lib/operations/outbox", () => ({ deliverNotificationEmail: mocks.deliver }));

import { trySendDealerListingNotifications } from "./dealer-listing";

const listingId = "10000000-0000-4000-8000-000000000001";
const otherListingId = "10000000-0000-4000-8000-000000000002";
const now = "2026-11-29T12:00:00.000Z";
const due = "2026-11-29T11:00:00.000Z";
const later = "2026-11-29T13:00:00.000Z";

type Notification = Record<string, unknown> & {
  id: string; event_type: string; entity_type: string; entity_id: string; recipient: string;
  payload: unknown; attempt_count: number; idempotency_key: string;
  status: "pending" | "failed" | "processing" | "sent" | "cancelled";
  next_attempt_at: string;
};
type Result = { data: unknown; error: { message: string } | null };
type Filter = { kind: "eq" | "in" | "lte" | "lt" | "gt"; column: string; value: unknown };

function notification(number: number, overrides: Partial<Notification> = {}): Notification {
  const suffix = String(number).padStart(12, "0");
  return {
    id: `50000000-0000-4000-8000-${suffix}`, event_type: "listing.published", entity_type: "listing",
    entity_id: listingId, recipient: `dealer-${number}@example.test`, payload: { listing_id: listingId },
    attempt_count: 0, idempotency_key: `listing.published:${listingId}:70000000-0000-4000-8000-${suffix}`,
    status: "pending", next_attempt_at: due, ...overrides,
  };
}

/** In-memory adapter evaluates query conditions against current rows when each statement executes. */
function database(initial: Notification[], options: {
  skipClaim?: boolean; readError?: boolean; claimError?: boolean; completionError?: boolean;
  readOverride?: Notification[]; claimOverride?: Notification;
} = {}) {
  const rows = structuredClone(initial);
  const reads: { ids: string[]; filters: Filter[]; limit: number }[] = [];
  const claims: Filter[][] = [];
  const matches = (row: Notification, filter: Filter) => {
    const current = row[filter.column] as string | number;
    if (filter.kind === "in") return (filter.value as unknown[]).includes(current);
    if (filter.kind === "eq") return current === filter.value;
    const value = filter.value as string | number;
    if (filter.kind === "lt") return current < value;
    if (filter.kind === "lte") return current <= value;
    return current > value;
  };

  class Query implements PromiseLike<Result> {
    filters: Filter[] = [];
    patch: Partial<Notification> | null = null;
    maxRows = Infinity;
    single = false;
    sort: { column: string; ascending: boolean }[] = [];
    select() { return this; }
    update(patch: Partial<Notification>) { this.patch = patch; return this; }
    eq(column: string, value: unknown) { this.filters.push({ kind: "eq", column, value }); return this; }
    in(column: string, value: unknown[]) { this.filters.push({ kind: "in", column, value }); return this; }
    lte(column: string, value: unknown) { this.filters.push({ kind: "lte", column, value }); return this; }
    lt(column: string, value: unknown) { this.filters.push({ kind: "lt", column, value }); return this; }
    gt(column: string, value: unknown) { this.filters.push({ kind: "gt", column, value }); return this; }
    order(column: string, { ascending }: { ascending: boolean }) { this.sort.push({ column, ascending }); return this; }
    limit(value: number) { this.maxRows = value; return this; }
    maybeSingle() { this.single = true; return this; }
    execute(): Result {
      if (this.patch) {
        claims.push(structuredClone(this.filters));
        if (options.claimError) return { data: null, error: { message: "database unavailable" } };
        if (options.skipClaim) return { data: null, error: null };
        const row = rows.find(item => this.filters.every(filter => matches(item, filter)));
        if (!row) return { data: null, error: null };
        Object.assign(row, this.patch);
        return { data: structuredClone(options.claimOverride ?? row), error: null };
      }
      if (options.readError) return { data: null, error: { message: "database unavailable" } };
      const selected = rows.filter(item => this.filters.every(filter => matches(item, filter))).sort((left, right) => {
        for (const { column, ascending } of this.sort) {
          const a = left[column] as string, b = right[column] as string;
          if (a !== b) return (a < b ? -1 : 1) * (ascending ? 1 : -1);
        }
        return 0;
      }).slice(0, this.maxRows);
      reads.push({ ids: selected.map(item => item.id), filters: structuredClone(this.filters), limit: this.maxRows });
      return { data: structuredClone(options.readOverride ?? selected), error: null };
    }
    then<T = Result, U = never>(fulfilled?: ((value: Result) => T | PromiseLike<T>) | null, rejected?: ((reason: unknown) => U | PromiseLike<U>) | null): Promise<T | U> {
      return Promise.resolve().then(() => this.execute()).then(fulfilled, rejected);
    }
  }

  const from = vi.fn((table: string) => {
    if (table !== "notification_outbox") throw new Error("Unexpected table");
    return new Query();
  });
  const rpc = vi.fn(async (name: string, args: Record<string, unknown>) => {
    if (name !== "complete_notification_delivery") throw new Error("Unexpected RPC");
    if (options.completionError) return { data: null, error: { message: "database unavailable" } };
    const row = rows.find(item => item.id === args.p_notification_id);
    if (!row || row.status !== "processing" || row.locked_by !== args.p_worker_id) return { data: null, error: { message: "notification_lease_not_owned" } };
    Object.assign(row, {
      status: args.p_sent ? "sent" : "failed", last_error: args.p_error,
      locked_by: null, locked_at: null,
      ...(args.p_sent ? {} : { next_attempt_at: later }),
    });
    return { data: null, error: null };
  });
  const admin = { from, rpc };
  mocks.createAdminClient.mockReturnValue(admin);
  return { rows, reads, claims, from, rpc, admin };
}

describe("dealer listing mail dispatch after publication", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(now));
    vi.stubEnv("RESEND_API_KEY", "fictitious-api-key");
    vi.stubEnv("RESEND_FROM_EMAIL", "Thijskooptuwauto <info@thijskooptuwauto.nl>");
    mocks.deliver.mockResolvedValue(undefined);
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers(); });

  it("does not create a privileged client for a missing key or invalid listing ID", async () => {
    vi.stubEnv("RESEND_API_KEY", undefined);
    expect(await trySendDealerListingNotifications(listingId)).toEqual({ sent: 0, failed: 0 });
    vi.stubEnv("RESEND_API_KEY", "fictitious-api-key");
    expect(await trySendDealerListingNotifications("not-a-listing")).toEqual({ sent: 0, failed: 0 });
    expect(mocks.createAdminClient).not.toHaveBeenCalled();
    expect(mocks.deliver).not.toHaveBeenCalled();
  });

  it("delivers only due messages for this listing and leaves other events, listings and ineligible states untouched", async () => {
    const eligible = notification(1);
    const untouched = [
      notification(2, { entity_id: otherListingId }),
      notification(3, { event_type: "bid.placed" }),
      notification(4, { entity_type: "application" }),
      notification(5, { status: "sent" }),
      notification(6, { status: "processing", locked_by: "other-worker" }),
      notification(7, { status: "cancelled" }),
      notification(8, { next_attempt_at: later }),
      notification(9, { attempt_count: 8 }),
    ];
    const db = database([eligible, ...untouched]);
    expect(await trySendDealerListingNotifications(listingId)).toEqual({ sent: 1, failed: 0 });
    expect(mocks.deliver).toHaveBeenCalledOnce();
    expect(mocks.deliver.mock.calls[0][0]).toMatchObject({ id: eligible.id, entity_id: listingId, status: "processing", attempt_count: 1, idempotency_key: eligible.idempotency_key });
    expect(db.rows[0]).toMatchObject({ status: "sent", attempt_count: 1, locked_by: null });
    expect(db.rows.slice(1)).toEqual(untouched);
    expect(db.rpc).toHaveBeenCalledWith("complete_notification_delivery", expect.objectContaining({ p_notification_id: eligible.id, p_sent: true, p_error: null }));
    expect(db.claims[0]).toEqual(expect.arrayContaining([
      { kind: "eq", column: "status", value: "pending" },
      { kind: "eq", column: "attempt_count", value: 0 },
      { kind: "lte", column: "next_attempt_at", value: now },
      { kind: "lt", column: "attempt_count", value: 8 },
    ]));
  });

  it("allows one delivery when two invocations read the same pending notification concurrently", async () => {
    const item = notification(1);
    const db = database([item]);
    const results = await Promise.all([trySendDealerListingNotifications(listingId), trySendDealerListingNotifications(listingId)]);
    expect(db.reads.filter(read => read.ids.includes(item.id))).toHaveLength(2);
    expect(results.reduce((count, result) => count + result.sent, 0)).toBe(1);
    expect(mocks.deliver).toHaveBeenCalledOnce();
    expect(db.rpc).toHaveBeenCalledOnce();
    expect(db.rows[0]).toMatchObject({ status: "sent", attempt_count: 1 });
  });

  it("does not send when another worker or cancellation wins before the atomic claim", async () => {
    const item = notification(1);
    const db = database([item], { skipClaim: true });
    expect(await trySendDealerListingNotifications(listingId)).toEqual({ sent: 0, failed: 0 });
    expect(mocks.deliver).not.toHaveBeenCalled();
    expect(db.rpc).not.toHaveBeenCalled();
    expect(db.rows).toEqual([item]);
  });

  it("records a provider failure for recovery instead of marking it sent", async () => {
    const db = database([notification(1, { status: "failed", attempt_count: 2 })]);
    mocks.deliver.mockRejectedValue(new Error("resend_status_403"));
    expect(await trySendDealerListingNotifications(listingId)).toEqual({ sent: 0, failed: 1 });
    expect(db.rows[0]).toMatchObject({ status: "failed", attempt_count: 3, last_error: "resend_status_403", next_attempt_at: later, locked_by: null });
    expect(db.rpc).toHaveBeenCalledWith("complete_notification_delivery", expect.objectContaining({ p_sent: false, p_error: "resend_status_403" }));
  });

  it("does not copy arbitrary provider error content into the outbox", async () => {
    const db = database([notification(1)]);
    mocks.deliver.mockRejectedValue(new Error("Provider detail including a private message or credential"));
    expect(await trySendDealerListingNotifications(listingId)).toEqual({ sent: 0, failed: 1 });
    expect(db.rows[0].last_error).toBe("dealer_listing_delivery_failed");
  });

  it("paginates through every approved recipient beyond the 25-row transport batch", async () => {
    const db = database(Array.from({ length: 61 }, (_, index) => notification(index + 1)));
    expect(await trySendDealerListingNotifications(listingId)).toEqual({ sent: 61, failed: 0 });
    expect(mocks.deliver).toHaveBeenCalledTimes(61);
    expect(db.rows.every(row => row.status === "sent" && row.attempt_count === 1)).toBe(true);
    expect(db.reads.map(read => read.ids.length)).toEqual([25, 25, 11, 0]);
  });

  it("finishes in-flight recipients and leaves the rest pending when the immediate-send budget expires", async () => {
    const db = database(Array.from({ length: 10 }, (_, index) => notification(index + 1)));
    mocks.deliver.mockImplementationOnce(async () => { vi.setSystemTime(Date.parse(now) + 46_000); });
    expect(await trySendDealerListingNotifications(listingId)).toEqual({ sent: 4, failed: 0 });
    expect(db.rows.slice(0, 4).every(row => row.status === "sent")).toBe(true);
    expect(db.rows.slice(4).every(row => row.status === "pending" && row.attempt_count === 0)).toBe(true);
  });

  it("refuses foreign-scope data returned by a read without delivering or claiming it", async () => {
    const db = database([notification(1)], { readOverride: [notification(2, { entity_id: otherListingId })] });
    await expect(trySendDealerListingNotifications(listingId)).rejects.toThrow("scope_mismatch");
    expect(mocks.deliver).not.toHaveBeenCalled();
    expect(db.claims).toHaveLength(0);
  });

  it("refuses a claim response for a different notification or listing", async () => {
    const db = database([notification(1)], { claimOverride: notification(2, { entity_id: otherListingId, status: "processing", attempt_count: 1 }) });
    await expect(trySendDealerListingNotifications(listingId)).rejects.toThrow("batch_incomplete");
    expect(mocks.deliver).not.toHaveBeenCalled();
    expect(db.rpc).not.toHaveBeenCalled();
  });

  it.each(["readError", "claimError"] as const)("does not send when the database %s prevents proving ownership", async option => {
    database([notification(1)], { [option]: true });
    await expect(trySendDealerListingNotifications(listingId)).rejects.toThrow();
    expect(mocks.deliver).not.toHaveBeenCalled();
  });

  it("preserves the processing lease when completion fails after provider acceptance", async () => {
    const db = database([notification(1)], { completionError: true });
    await expect(trySendDealerListingNotifications(listingId)).rejects.toThrow("batch_incomplete");
    expect(mocks.deliver).toHaveBeenCalledOnce();
    expect(db.rows[0]).toMatchObject({ status: "processing", attempt_count: 1 });
    expect(db.rows[0].locked_by).toEqual(expect.any(String));
    expect(db.rpc).toHaveBeenCalledWith("complete_notification_delivery", expect.objectContaining({ p_sent: true }));
  });
});
