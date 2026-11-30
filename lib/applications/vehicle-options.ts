export const MAX_CUSTOM_OPTIONS = 8;
export const MAX_CUSTOM_OPTION_LENGTH = 60;

/** Combine checked and free-text options without empty or duplicate entries. */
export function collectVehicleOptions(checked: string[], custom: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of [...checked, ...custom.slice(0, MAX_CUSTOM_OPTIONS).map((value) => value.slice(0, MAX_CUSTOM_OPTION_LENGTH))]) {
    const value = raw.trim().replace(/\s+/g, " ");
    const key = value.toLocaleLowerCase("nl-NL");
    if (!value || seen.has(key)) continue;
    seen.add(key);
    result.push(value);
  }
  return result;
}
