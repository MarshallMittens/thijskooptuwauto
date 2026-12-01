export const TRUST_SLIDE_INTERVAL_MS = 4000;

export function nextTrustSlide(index: number, count: number, direction = 1): number {
  if (!Number.isInteger(count) || count < 1) return 0;
  return ((index + direction) % count + count) % count;
}
