import { describe, expect, it } from "vitest";
import { SALES_BASELINE_AT, SALES_SCHEDULE_START_AT, advanceSalesSnapshot, initialSalesSnapshot, isSalesSnapshot, salesCounterCutoff, salesSnapshot, scheduledSalesIncrease } from "./sales-counter";

const start = Date.parse(SALES_SCHEDULE_START_AT);
const period = 3 * 24 * 60 * 60 * 1000;

describe("three-day sales counter", () => {
  it("keeps the historical baseline until 6 December at midnight in Amsterdam", () => {
    expect(initialSalesSnapshot).toEqual({ total: 4292, asOf: SALES_BASELINE_AT });
    for (const now of [start - 1, start, start + period - 1, NaN, Infinity]) {
      expect(salesCounterCutoff(now)).toBe(SALES_BASELINE_AT);
      expect(scheduledSalesIncrease(now)).toBe(0);
    }
    expect(salesCounterCutoff(start + period)).toBe("2026-12-05T23:00:00.000Z");
    expect(scheduledSalesIncrease(start + period)).toBe(1);
  });

  it("adds the same 1–3 once per completed period and catches up after missed visits", () => {
    let previous = 0;
    const seen = new Set<number>();
    for (let index = 1; index <= 120; index += 1) {
      const now = start + index * period;
      const total = scheduledSalesIncrease(now);
      const increase = total - previous;
      expect(increase).toBeGreaterThanOrEqual(1);
      expect(increase).toBeLessThanOrEqual(3);
      expect(scheduledSalesIncrease(now + 60_000)).toBe(total);
      expect(scheduledSalesIncrease(now)).toBe(total);
      seen.add(increase);
      previous = total;
    }
    expect([...seen].sort()).toEqual([1, 2, 3]);
    expect(scheduledSalesIncrease(start + 6 * period)).toBe(12);
    expect(scheduledSalesIncrease(start + 12 * period)).toBe(24);
  });

  it("uses Amsterdam calendar dates through daylight-saving changes", () => {
    expect(salesCounterCutoff(Date.parse("2027-03-29T21:59:59.999Z"))).toBe("2027-03-26T23:00:00.000Z");
    expect(salesCounterCutoff(Date.parse("2027-03-29T22:00:00.000Z"))).toBe("2027-03-29T22:00:00.000Z");
    expect(salesCounterCutoff(Date.parse("2027-04-01T21:59:59.999Z"))).toBe("2027-03-29T22:00:00.000Z");
    expect(salesCounterCutoff(Date.parse("2027-04-01T22:00:00.000Z"))).toBe("2027-04-01T22:00:00.000Z");
    expect(salesCounterCutoff(Date.parse("2027-10-31T22:59:59.999Z"))).toBe("2027-10-28T22:00:00.000Z");
    expect(salesCounterCutoff(Date.parse("2027-10-31T23:00:00.000Z"))).toBe("2027-10-31T23:00:00.000Z");
  });

  it("adds confirmed database sales separately without counting schedule growth twice", () => {
    const firstDate = salesCounterCutoff(start + period);
    expect(salesSnapshot(0, firstDate).total).toBe(4293);
    const first = salesSnapshot(7, firstDate);
    expect(first.total).toBe(4300);
    const next = advanceSalesSnapshot(first, start + 2 * period);
    expect(next).toEqual({ total: 4303, asOf: "2026-12-08T23:00:00.000Z" });
    expect(advanceSalesSnapshot(next, start + 2 * period)).toBe(next);
    expect(advanceSalesSnapshot(next, start + period)).toBe(next);
    expect(advanceSalesSnapshot(next, start + 6 * period).total).toBe(4311);
    expect(advanceSalesSnapshot(initialSalesSnapshot, start + 6 * period).total).toBe(4304);
  });

  it.each([-1, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER])("rejects invalid database counts %s", count => {
    expect(() => salesSnapshot(count, SALES_BASELINE_AT)).toThrow("invalid_sales_count");
  });

  it("accepts only canonical reporting dates and totals that include scheduled growth", () => {
    expect(isSalesSnapshot(initialSalesSnapshot)).toBe(true);
    expect(isSalesSnapshot({ total: 4300, asOf: "2026-12-05T23:00:00.000Z" })).toBe(true);
    expect(isSalesSnapshot({ total: 4400, asOf: "2027-03-29T22:00:00.000Z" })).toBe(true);
    for (const input of [null, {}, { total: 4291, asOf: SALES_BASELINE_AT }, { total: 4292.1, asOf: SALES_BASELINE_AT }, { total: 4300, asOf: "2026-12-04T00:00:00.000Z" }, { total: 4292, asOf: "2026-12-05T23:00:00.000Z" }, { total: 4300, asOf: "2026-12-05T23:00:00Z" }]) expect(isSalesSnapshot(input)).toBe(false);
    expect(() => salesSnapshot(0, "not-a-date")).toThrow("invalid_sales_date");
  });
});
