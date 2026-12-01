import { describe, expect, it } from "vitest";
import { nextTrustTickerPosition, TICKER_END_HOLD_MS, TICKER_STEP_MS } from "./trust-ticker";

describe("horizontale USP-balk", () => {
  it("moves gradually and never overshoots the last item", () => {
    expect(nextTrustTickerPosition(0, 500, 0)).toEqual({ position: 1, heldAtEnd: 0 });
    expect(nextTrustTickerPosition(499.4, 500, 0)).toEqual({ position: 500, heldAtEnd: 0 });
    expect(nextTrustTickerPosition(10, 0, 0)).toEqual({ position: 0, heldAtEnd: 0 });
  });
  it("holds the last position and loops back to the first", () => {
    expect(nextTrustTickerPosition(500, 500, 0)).toEqual({ position: 500, heldAtEnd: TICKER_STEP_MS });
    expect(nextTrustTickerPosition(500, 500, TICKER_END_HOLD_MS - TICKER_STEP_MS)).toEqual({ position: 0, heldAtEnd: 0 });
  });
});
