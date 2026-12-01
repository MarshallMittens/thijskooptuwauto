// The owner supplied this historical total at the start of the counter.
export const SALES_BASELINE = 4292;
export const SALES_BASELINE_AT = "2026-12-01T10:28:00.000Z";
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

export type SalesSnapshot = { total: number; asOf: string };
export const initialSalesSnapshot: SalesSnapshot = { total: SALES_BASELINE, asOf: SALES_BASELINE_AT };

/** Count only sales in completed weeks after the historical baseline. The
 * schedule is anchored once; refreshes and redeployments never add a sale.
 */
export function weeklySalesCutoff(now: number): string {
  const start = Date.parse(SALES_BASELINE_AT);
  if (!Number.isFinite(now) || now <= start) return SALES_BASELINE_AT;
  const completedWeeks = Math.floor((now - start) / WEEK_MS);
  return new Date(start + completedWeeks * WEEK_MS).toISOString();
}

export function salesSnapshot(count: number, asOf: string): SalesSnapshot {
  if (!Number.isSafeInteger(count) || count < 0 || !Number.isSafeInteger(SALES_BASELINE + count)) {
    throw new Error("invalid_sales_count");
  }
  return { total: SALES_BASELINE + count, asOf };
}

export function isSalesSnapshot(value: unknown): value is SalesSnapshot {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<SalesSnapshot>;
  if (typeof item.total !== "number" || !Number.isSafeInteger(item.total) || item.total < SALES_BASELINE || typeof item.asOf !== "string") return false;
  const date = Date.parse(item.asOf);
  return Number.isFinite(date) && date >= Date.parse(SALES_BASELINE_AT) && weeklySalesCutoff(date) === item.asOf;
}

export function formatSalesSnapshotDate(value: string) {
  return new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Amsterdam" }).format(new Date(value));
}
