// The owner supplied this historical total at the start of the counter.
export const SALES_BASELINE = 4292;
export const SALES_BASELINE_AT = "2026-12-01T10:28:00.000Z";
export const SALES_SCHEDULE_START_AT = "2026-12-02T23:00:00.000Z";
const DAY_MS = 24 * 60 * 60 * 1000;
const SCHEDULE_START_DAY = Date.UTC(2026, 11, 3) / DAY_MS;
// One shared sequence: visits, refreshes and deployments never choose a new value.
const SCHEDULE_INCREMENTS = [1, 3, 2, 2, 1, 3] as const;
const SCHEDULE_CYCLE_TOTAL = SCHEDULE_INCREMENTS.reduce<number>((sum, value) => sum + value, 0);
const amsterdamParts = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Amsterdam", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23",
});

export type SalesSnapshot = { total: number; asOf: string };
export const initialSalesSnapshot: SalesSnapshot = { total: SALES_BASELINE, asOf: SALES_BASELINE_AT };

function localParts(now: number) {
  const parts = amsterdamParts.formatToParts(now);
  const value = (type: string) => Number(parts.find(part => part.type === type)?.value);
  return { year: value("year"), month: value("month"), day: value("day"), hour: value("hour") };
}

function completedPeriods(now: number) {
  if (!Number.isFinite(now) || Number.isNaN(new Date(now).getTime()) || now < Date.parse(SALES_SCHEDULE_START_AT)) return 0;
  const { year, month, day } = localParts(now);
  return Math.max(0, Math.floor((Date.UTC(year, month - 1, day) / DAY_MS - SCHEDULE_START_DAY) / 3));
}

/** Reporting boundaries are every third midnight in Amsterdam, including DST. */
export function salesCounterCutoff(now: number): string {
  const periods = completedPeriods(now);
  if (periods === 0) return SALES_BASELINE_AT;
  const utcDay = (SCHEDULE_START_DAY + periods * 3) * DAY_MS;
  const { year, month, day, hour } = localParts(utcDay);
  const offset = Date.UTC(year, month - 1, day, hour) - utcDay;
  return new Date(utcDay - offset).toISOString();
}

/** Scheduled display growth is separate from the database's actual sales. */
export function scheduledSalesIncrease(now: number): number {
  const periods = completedPeriods(now);
  const cycles = Math.floor(periods / SCHEDULE_INCREMENTS.length);
  const remainder = periods % SCHEDULE_INCREMENTS.length;
  return cycles * SCHEDULE_CYCLE_TOTAL + SCHEDULE_INCREMENTS.slice(0, remainder).reduce<number>((sum, value) => sum + value, 0);
}

export function salesSnapshot(count: number, asOf: string): SalesSnapshot {
  if (salesCounterCutoff(Date.parse(asOf)) !== asOf) throw new Error("invalid_sales_date");
  const total = SALES_BASELINE + count + scheduledSalesIncrease(Date.parse(asOf));
  if (!Number.isSafeInteger(count) || count < 0 || !Number.isSafeInteger(total)) {
    throw new Error("invalid_sales_count");
  }
  return { total, asOf };
}

export function isSalesSnapshot(value: unknown): value is SalesSnapshot {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<SalesSnapshot>;
  if (typeof item.total !== "number" || !Number.isSafeInteger(item.total) || item.total < SALES_BASELINE || typeof item.asOf !== "string") return false;
  const date = Date.parse(item.asOf);
  return Number.isFinite(date) && date >= Date.parse(SALES_BASELINE_AT) && salesCounterCutoff(date) === item.asOf && item.total >= SALES_BASELINE + scheduledSalesIncrease(date);
}

/** Advance the schedule during an outage, retaining the last known real count. */
export function advanceSalesSnapshot(snapshot: SalesSnapshot, now: number): SalesSnapshot {
  const asOf = salesCounterCutoff(now);
  if (asOf <= snapshot.asOf) return snapshot;
  const recordedSales = snapshot.total - SALES_BASELINE - scheduledSalesIncrease(Date.parse(snapshot.asOf));
  return salesSnapshot(recordedSales, asOf);
}

export function formatSalesSnapshotDate(value: string) {
  return new Intl.DateTimeFormat("nl-NL", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Amsterdam" }).format(new Date(value));
}
