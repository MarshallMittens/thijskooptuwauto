import "server-only";

import { z } from "zod";

const endpoint = "https://geveild.com/faillissementen/feed/?format=json";
const maximumBytes = 1024 * 1024;
const priority = { uitgesproken: 1, geveild: 2, "veiling-loopt": 3 };
const label = z.string().trim().max(250);
const listing = z.object({
  bedrijf: label.min(1),
  url: z.string().regex(/^https:\/\/geveild\.com\/faillissement\/[a-z0-9][a-z0-9-]{0,249}\/$/),
  plaats: label.max(150), provincie: label, land: label, branche: label, rubriek: label,
  status: z.enum(["uitgesproken", "veiling-loopt", "geveild"]),
  datum: z.string().date(),
  kavels: z.number().int().nonnegative().safe(),
  verkocht: z.number().int().nonnegative().safe(),
  veilinghuis: label,
});
const feed = z.object({
  bron: z.literal("Geveild.com"),
  bijgewerkt: z.string().datetime({ offset: true }),
  items: z.array(listing).min(1).max(2000),
});

export type Listing = {
  company: string; url: string; city: string; province: string; branch: string; category: string;
  status: keyof typeof priority; date: string; lots: number; house: string;
  vehicleLots?: { id: string; url: string; label: string }[];
};
export type Feed = { updated: string; items: Listing[] };

// Bound the decoded response even on compressed or chunked transfers.
async function readFeed(response: Response) {
  if (!response.body) throw new Error("provider_invalid_response");
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0, text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > maximumBytes) {
      await reader.cancel();
      throw new Error("provider_too_large");
    }
    text += decoder.decode(value, { stream: true });
  }
  const parsed = feed.safeParse(JSON.parse(text + decoder.decode()));
  if (!parsed.success) throw new Error("provider_invalid_response");
  return parsed.data;
}

export async function loadGeveild(request: typeof fetch = fetch): Promise<Feed> {
  const signal = AbortSignal.timeout(10_000);
  try {
    const response = await request(endpoint, {
      headers: { Accept: "application/json" }, signal, redirect: "error", cache: "no-store",
    });
    if (response.status !== 200) {
      await response.body?.cancel();
      throw new Error(`provider_status_${response.status}`);
    }
    const { bijgewerkt, items } = await readFeed(response);
    const cases = new Map<string, Listing>();
    for (const row of items) {
      if (row.land !== "NL") continue;
      const current = cases.get(row.url);
      if (current && (priority[current.status] > priority[row.status]
        || (current.status === row.status && current.date >= row.datum))) continue;
      cases.set(row.url, {
        company: row.bedrijf, url: row.url, city: row.plaats, province: row.provincie,
        branch: row.branche, category: row.rubriek, status: row.status,
        date: row.datum, lots: row.kavels, house: row.veilinghuis,
      });
    }
    if (!cases.size) throw new Error("provider_no_dutch_items");
    return { updated: bijgewerkt, items: [...cases.values()] };
  } catch (error) {
    if (error instanceof Error && /^provider_(?:status_\d{3}|invalid_response|too_large|no_dutch_items)$/.test(error.message)) throw error;
    if (error instanceof SyntaxError) throw new Error("provider_invalid_response");
    throw new Error(signal.aborted ? "provider_timeout" : "provider_unavailable");
  }
}
