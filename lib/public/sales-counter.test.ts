import { describe, expect, it } from "vitest";
import { SALES_BASELINE_AT, initialSalesSnapshot, isSalesSnapshot, salesSnapshot, weeklySalesCutoff } from "./sales-counter";

const start = Date.parse(SALES_BASELINE_AT);
const week = 7 * 24 * 60 * 60 * 1000;

describe("weekly sales counter", () => {
  it("uses the supplied historical baseline until the first completed week", () => {
    expect(initialSalesSnapshot).toEqual({ total: 4292, asOf: SALES_BASELINE_AT });
    for (const now of [start - 1, start, start + week - 1, NaN]) expect(weeklySalesCutoff(now)).toBe(SALES_BASELINE_AT);
  });
  it("advances only at completed week boundaries and catches up without random increases", () => {
    expect(weeklySalesCutoff(start + week)).toBe("2026-12-08T10:28:00.000Z");
    expect(weeklySalesCutoff(start + 3 * week + 123)).toBe("2026-12-22T10:28:00.000Z");
    expect(salesSnapshot(0, weeklySalesCutoff(start + week)).total).toBe(4292);
    expect(salesSnapshot(7, weeklySalesCutoff(start + week)).total).toBe(4299);
    expect(salesSnapshot(12, weeklySalesCutoff(start + week)).total).toBe(4304);
  });
  it.each([-1, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER])("rejects invalid counts %s", count => {
    expect(() => salesSnapshot(count, SALES_BASELINE_AT)).toThrow("invalid_sales_count");
  });
  it("accepts only whole, dated snapshots on the established weekly boundaries", () => {
    expect(isSalesSnapshot(initialSalesSnapshot)).toBe(true);
    expect(isSalesSnapshot({ total: 4300, asOf: "2026-12-08T10:28:00.000Z" })).toBe(true);
    for (const input of [null, {}, { total: 4291, asOf: SALES_BASELINE_AT }, { total: 4292.1, asOf: SALES_BASELINE_AT }, { total: 4300, asOf: "2026-12-04T00:00:00.000Z" }]) expect(isSalesSnapshot(input)).toBe(false);
  });
});
