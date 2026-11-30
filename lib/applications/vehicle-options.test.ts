import { describe, expect, it } from "vitest";
import { collectVehicleOptions, MAX_CUSTOM_OPTIONS, MAX_CUSTOM_OPTION_LENGTH } from "./vehicle-options";

describe("collectVehicleOptions", () => {
  it("combines checked options with trimmed free-text options", () => {
    expect(collectVehicleOptions(["Airco"], ["  Head-up display  ", "", "  ", "360 camera"])).toEqual(["Airco", "Head-up display", "360 camera"]);
  });
  it("removes case-insensitive duplicates including checked options", () => {
    expect(collectVehicleOptions(["Airco"], ["airco", "Head-up  display", "HEAD-UP DISPLAY"])).toEqual(["Airco", "Head-up display"]);
  });
  it("limits the number and length of custom options", () => {
    const custom = Array.from({ length: MAX_CUSTOM_OPTIONS + 1 }, (_, index) => index + "x".repeat(100));
    const result = collectVehicleOptions([], custom);
    expect(result).toHaveLength(MAX_CUSTOM_OPTIONS);
    expect(result.every((item) => item.length <= MAX_CUSTOM_OPTION_LENGTH)).toBe(true);
  });
  it("keeps existing checkbox-only applications unchanged", () => {
    expect(collectVehicleOptions(["Bluetooth", "Trekhaak"], [""])).toEqual(["Bluetooth", "Trekhaak"]);
  });
});
