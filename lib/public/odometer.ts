export const ODOMETER_MIN_DIGITS = 6;

/** Leading zeroes are display-only: 004292 still represents 4292 cars. */
export function odometerDigits(value: number, minimum = ODOMETER_MIN_DIGITS) {
  if (!Number.isSafeInteger(value) || value < 0) throw new Error("invalid_odometer_value");
  return String(value).padStart(minimum, "0").split("");
}

/** A drum travels forwards through whole digits, including 9 -> 0. */
export function odometerWheelDigits(from: string, to: string): string[] {
  const start = Number(from), end = Number(to);
  if (!/^\d$/.test(from) || !/^\d$/.test(to)) throw new Error("invalid_odometer_digit");
  const distance = (end - start + 10) % 10;
  return Array.from({ length: distance + 1 }, (_, step) => String((start + step) % 10));
}
