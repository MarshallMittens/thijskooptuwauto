import { describe, expect, it } from "vitest";
import { odometerDigits, odometerWheelDigits } from "./odometer";

describe("mechanical rolling odometer", () => {
  it("uses six wheels with two leading zeroes for 4292 and preserves larger totals", () => {
    expect(odometerDigits(4292)).toEqual(["0", "0", "4", "2", "9", "2"]);
    expect(odometerDigits(1234567).join("")).toBe("1234567");
  });
  it("rotates through adjacent digits and wraps around nine without losing the target", () => {
    expect(odometerWheelDigits("9", "2")).toEqual(["9", "0", "1", "2"]);
    expect(odometerWheelDigits("2", "2")).toEqual(["2"]);
    expect(odometerWheelDigits("0", "9")).toHaveLength(10);
  });
  it("rejects fractional and invalid digits", () => {
    expect(() => odometerDigits(1.5)).toThrow("invalid_odometer_value");
    expect(() => odometerWheelDigits("x", "0")).toThrow("invalid_odometer_digit");
  });
});
