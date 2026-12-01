// Move the native scroll viewport, not a cloned inaccessible link. At the end
// every USP has passed the viewport; hold it briefly before starting again.
export const TICKER_STEP_MS = 40;
export const TICKER_END_HOLD_MS = 1400;

export function nextTrustTickerPosition(position: number, maximum: number, heldAtEnd: number) {
  if (maximum <= 0) return { position: 0, heldAtEnd: 0 };
  if (position >= maximum - 0.5) {
    return heldAtEnd + TICKER_STEP_MS >= TICKER_END_HOLD_MS
      ? { position: 0, heldAtEnd: 0 }
      : { position: maximum, heldAtEnd: heldAtEnd + TICKER_STEP_MS };
  }
  return { position: Math.min(maximum, position + 1), heldAtEnd: 0 };
}
