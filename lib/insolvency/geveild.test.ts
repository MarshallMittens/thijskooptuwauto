import { describe, expect, it, vi } from "vitest";

import { loadGeveild } from "./geveild";

vi.mock("server-only", () => ({}));

const item = {
  bedrijf: "Test Koeriers B.V.", url: "https://geveild.com/faillissement/test-koeriers-123/",
  plaats: "Voorbeelddam", provincie: "", land: "NL", branche: "autos", rubriek: "autos-en-voertuigen",
  status: "veiling-loopt", datum: "2027-01-05", kavels: 18, verkocht: 0, veilinghuis: "Testveiling",
};
const updated = "2026-12-17T09:00:00+00:00";
const feed = { bron: "Geveild.com", bijgewerkt: updated, items: [item] };
const read = (items: unknown[]) => loadGeveild(async () => Response.json({ ...feed, items }));

describe("Geveild.com feed", () => {
  it("requests only the public feed, keeps Dutch items and preserves future auction dates", async () => {
    const urls: string[] = [];
    const result = await loadGeveild(async (url, init) => {
      urls.push(String(url));
      expect(init?.signal).toBeInstanceOf(AbortSignal);
      expect(init?.redirect).toBe("error");
      expect(init?.cache).toBe("no-store");
      expect(new Headers(init?.headers).get("Authorization")).toBeNull();
      return Response.json({ ...feed, items: [
        item, { ...item, url: item.url.replace("123", "456"), land: "BE" },
        { ...item, url: item.url.replace("123", "789"), land: "" },
      ] });
    });
    expect(urls).toEqual(["https://geveild.com/faillissementen/feed/?format=json"]);
    expect(result).toEqual({ updated, items: [{
      company: item.bedrijf, url: item.url, city: item.plaats, province: "", branch: item.branche,
      category: item.rubriek, status: item.status, date: item.datum, lots: 18, house: item.veilinghuis,
    }] });
  });

  it("prioritises ongoing auctions over past auctions and declarations regardless of input order", async () => {
    const announced = { ...item, status: "uitgesproken", branche: "", rubriek: "", veilinghuis: "", kavels: 0 };
    const closed = { ...item, status: "geveild", verkocht: 10 };
    const earlier = { ...item, datum: "2026-12-21" };
    const rows = [announced, closed, earlier, item];
    expect(await read(rows)).toEqual(await read([item]));
    expect(await read(rows.reverse())).toEqual(await read([item]));
    expect(await read([closed, announced])).toEqual(await read([closed]));
  });

  it.each([
    "https://geveild.com.evil.test/faillissement/voorbeeld/",
    "https://geveild.com@evil.test/faillissement/voorbeeld/",
    "http://geveild.com/faillissement/voorbeeld/",
    "https://geveild.com/faillissement/../",
    "https://geveild.com/faillissement/%2e%2e/",
    "https://geveild.com/faillissement/voorbeeld/?next=evil",
    "https://geveild.com/faillissementen/voorbeeld/",
  ])("rejects links outside the dossier path %s", async url => {
    await expect(read([{ ...item, url }])).rejects.toThrow("provider_invalid_response");
  });

  it("treats unusable data as a failed check", async () => {
    await expect(read([])).rejects.toThrow("provider_invalid_response");
    await expect(read([{ ...item, land: "DE" }])).rejects.toThrow("provider_no_dutch_items");
    await expect(read([{ ...item, datum: "2026-02-31" }])).rejects.toThrow("provider_invalid_response");
    await expect(read([{ ...item, status: "onbekend" }])).rejects.toThrow("provider_invalid_response");
    await expect(loadGeveild(async () => Response.json({ ...feed, bron: "ander" }))).rejects.toThrow("provider_invalid_response");
    await expect(loadGeveild(async () => new Response("<html>"))).rejects.toThrow("provider_invalid_response");
  });

  it("caps bytes and shields private upstream diagnostics", async () => {
    await expect(loadGeveild(async () => new Response("x".repeat(1024 * 1024 + 1)))).rejects.toThrow("provider_too_large");
    await expect(loadGeveild(async () => new Response("sensitive", { status: 503 }))).rejects.toThrow(/^provider_status_503$/);
    await expect(loadGeveild(async () => { throw new Error("sensitive"); })).rejects.toThrow(/^provider_unavailable$/);
  });
});
