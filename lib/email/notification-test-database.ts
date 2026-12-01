import type { SupabaseClient } from "@supabase/supabase-js";
import { vi } from "vitest";

export const testEntityId = "10000000-0000-4000-8000-000000000001";
export const testNow = "2026-11-29T12:00:00.000Z";
export type TestNotification = Record<string, unknown> & {
  id: string; event_type: string; entity_type: string; entity_id: string; recipient: string; payload: unknown;
  attempt_count: number; idempotency_key: string; status: string; next_attempt_at: string; created_at: string;
};
type Filter = { operation: "eq" | "in" | "not_in" | "lt" | "lte" | "gt" | "gte"; column: string; value: unknown };
type Result = { data: unknown; error: { message: string } | null };

export function testNotification(number = 1, overrides: Partial<TestNotification> = {}): TestNotification {
  return { id: `50000000-0000-4000-8000-${String(number).padStart(12, "0")}`, event_type: "application.received", entity_type: "application",
    entity_id: testEntityId, recipient: "seller@example.test", payload: { full_name: "Test Verkoper" }, attempt_count: 0,
    idempotency_key: `application.received:${testEntityId}`, status: "pending", next_attempt_at: "2026-11-29T11:00:00.000Z",
    created_at: "2026-11-29T11:30:00.000Z", ...overrides };
}

/** Executing conditions against the current row models a compare-and-set, rather than canned replies. */
export function notificationTestDatabase(initial: TestNotification[], options: {
  completionError?: boolean; readError?: boolean; claimError?: boolean; skipClaim?: boolean; foreignRead?: TestNotification[];
  beforeClaim?: (rows: TestNotification[]) => void;
} = {}) {
  const rows = structuredClone(initial);
  const statements: { filters: Filter[]; patch: Record<string, unknown> | null; limit: number }[] = [];
  class Query implements PromiseLike<Result> {
    filters: Filter[] = []; patch: Record<string, unknown> | null = null; maxRows = Infinity; selected = false; single = false;
    sorting: { column: string; ascending: boolean }[] = [];
    select() { this.selected = true; return this; }
    update(patch: Record<string, unknown>) { this.patch = patch; return this; }
    eq(column: string, value: unknown) { this.filters.push({ operation: "eq", column, value }); return this; }
    in(column: string, value: unknown[]) { this.filters.push({ operation: "in", column, value }); return this; }
    not(column: string, op: string, value: string) { if (op !== "in") throw new Error("Unexpected operator"); this.filters.push({ operation: "not_in", column, value: value.slice(1, -1).split(",") }); return this; }
    lt(column: string, value: unknown) { this.filters.push({ operation: "lt", column, value }); return this; }
    lte(column: string, value: unknown) { this.filters.push({ operation: "lte", column, value }); return this; }
    gt(column: string, value: unknown) { this.filters.push({ operation: "gt", column, value }); return this; }
    gte(column: string, value: unknown) { this.filters.push({ operation: "gte", column, value }); return this; }
    order(column: string, { ascending }: { ascending: boolean }) { this.sorting.push({ column, ascending }); return this; }
    limit(value: number) { this.maxRows = value; return this; }
    maybeSingle() { this.single = true; return this; }
    execute(): Result {
      statements.push({ filters: structuredClone(this.filters), patch: structuredClone(this.patch), limit: this.maxRows });
      const claim = this.patch?.status === "processing";
      if (claim) options.beforeClaim?.(rows);
      if ((claim && options.claimError) || (!this.patch && options.readError)) return { data: null, error: { message: "database unavailable" } };
      if (claim && options.skipClaim) return { data: null, error: null };
      const selected = rows.filter(row => this.filters.every(({ operation, column, value }) => {
        const current = row[column] as string | number;
        if (operation === "eq") return current === value;
        if (operation === "in") return (value as unknown[]).includes(current);
        if (operation === "not_in") return !(value as unknown[]).includes(current);
        if (current === null || current === undefined) return false;
        if (operation === "lt") return current < (value as string | number);
        if (operation === "lte") return current <= (value as string | number);
        if (operation === "gt") return current > (value as string | number);
        return current >= (value as string | number);
      })).sort((a, b) => {
        for (const { column, ascending } of this.sorting) {
          if (a[column] !== b[column]) return ((a[column] as string) < (b[column] as string) ? -1 : 1) * (ascending ? 1 : -1);
        }
        return 0;
      }).slice(0, this.maxRows);
      if (this.patch) for (const row of selected) Object.assign(row, this.patch);
      const data = !this.patch && options.foreignRead ? options.foreignRead : selected;
      return { data: this.patch && !this.selected ? null : structuredClone(this.single ? data[0] ?? null : data), error: null };
    }
    then<T = Result, U = never>(fulfilled?: ((value: Result) => T | PromiseLike<T>) | null, rejected?: ((reason: unknown) => U | PromiseLike<U>) | null): Promise<T | U> {
      return Promise.resolve().then(() => this.execute()).then(fulfilled, rejected);
    }
  }
  const from = vi.fn((table: string) => { if (table !== "notification_outbox") throw new Error("Unexpected table"); return new Query(); });
  const rpc = vi.fn(async (name: string, args: Record<string, unknown>) => {
    if (name === "start_operation_run") return { data: "90000000-0000-4000-8000-000000000001", error: null };
    if (name === "finish_operation_run") return { data: null, error: null };
    if (name !== "complete_notification_delivery") throw new Error("Unexpected RPC");
    if (options.completionError) return { data: null, error: { message: "completion failed" } };
    const row = rows.find(item => item.id === args.p_notification_id);
    if (!row || row.status !== "processing" || row.locked_by !== args.p_worker_id) return { data: null, error: { message: "lease not owned" } };
    Object.assign(row, { status: args.p_sent ? "sent" : "failed", last_error: args.p_error, locked_by: null, locked_at: null,
      ...(args.p_sent ? {} : { next_attempt_at: "2026-11-29T12:05:00.000Z" }) });
    return { data: null, error: null };
  });
  return { rows, statements, from, rpc, admin: { from, rpc } as unknown as SupabaseClient };
}
