import { describe, expect, it } from "vitest";
import { nextTrustSlide } from "./trust-ticker";

describe("single-item trust carousel", () => {
  it("cycles through the four benefits and returns to the first", () => {
    expect([0, 1, 2, 3].map(index => nextTrustSlide(index, 4))).toEqual([1, 2, 3, 0]);
  });
  it("allows reverse swipes and handles an empty or single carousel", () => {
    expect(nextTrustSlide(0, 4, -1)).toBe(3);
    expect(nextTrustSlide(0, 0)).toBe(0);
    expect(nextTrustSlide(0, 1)).toBe(0);
  });
});
