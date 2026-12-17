import { describe, expect, it, vi } from "vitest";

import { createProvider } from "./provider";

vi.mock("server-only", () => ({}));

const today = "2026-12-17", since = "2026-12-14";
const row = {
  id: "fake1", name: "Voorbeeld Bouw B.V.", slug: "voorbeeld-bouw", status: "active",
  procedure: "F", insolvency_number: "f. 00 / 26 / 101", declared_on: "2026-12-16", terminated_on: null,
  legal_form: null, sbi_code: "41.20", location: { city: "Voorbeelddam" },
  curator: { name: "Voorbeeldcurator", slug: "testcurator" }, last_report_on: null, report_count: 0,
};
const item = {
  id: row.id, name: row.name, number: "F.00/26/101", declared: row.declared_on, terminated: null,
  city: row.location.city, curator: row.curator, url: "https://faillissement.app/faillissement/voorbeeld-bouw",
  sbi: row.sbi_code, lastReport: since, reportCount: 1,
};
const docs = { data: [
  { kind: "publication", id: "other", date: today },
  { kind: "report", id: "new", date: since, url: "https://example.test/never-fetch" },
  { kind: "report", id: "old", date: "2026-10-01" },
] };
const page = (data: unknown[], page = 1, last_page = 1) => ({ data, meta: { page, last_page } });
function fixture(...payloads: unknown[]) {
  const calls: URL[] = [];
  const provider = createProvider("test-only", async (url, init) => {
    calls.push(new URL(url));
    expect(new URL(url).origin).toBe("https://api.faillissement.app");
    expect(init.redirect).toBe("error");
    expect(init.cache).toBe("no-store");
    expect(new Headers(init.headers).get("Authorization")).toBe("Bearer test-only");
    const next = payloads.shift();
    return next instanceof Response ? next : Response.json(next);
  });
  return { ...provider, calls };
}

describe("Faillissement.app import", () => {
  it("pages both streams, deduplicates and stops below the report window", async () => {
    const updated = { ...row, last_report_on: since, report_count: 1 };
    const older = { ...updated, id: "fake2", insolvency_number: "F.00/26/102", declared_on: "2026-02-01" };
    const source = fixture(page([row], 1, 2), page([row], 2, 2), page([updated], 1, 3),
      page([older, { ...older, id: "skip", last_report_on: "2026-12-13" }], 2, 3));
    expect(await source.recent(since, today)).toEqual([item, {
      ...item, id: older.id, number: older.insolvency_number, declared: older.declared_on,
    }]);
    expect(source.calls.map(url => url.searchParams.get("page"))).toEqual(["1", "2", "1", "2"]);
    expect(source.calls[0].searchParams.get("cir_publication_from")).toBe(since);
    expect(source.calls[0].searchParams.get("cir_publication_to")).toBe(today);
    expect(source.calls[2].searchParams.get("sort")).toBe("last_report_desc");
    expect(source.calls[2].searchParams.get("has_report")).toBe("1");
    expect(source.calls.every(url => url.searchParams.get("per_page") === "100")).toBe(true);
  });

  it("excludes individuals, partnerships, unknown legal forms, non-bankruptcies and future declarations", async () => {
    const rejected = [
      { legal_form: "natuurlijk persoon" }, { legal_form: "eenmanszaak" }, { legal_form: "vof" },
      { name: "Voorbeeld zonder rechtsvorm" }, { insolvency_number: "S.00/26/12" },
      { procedure: "surseance van betaling" }, { declared_on: "2026-12-18" },
    ];
    const source = fixture(page(rejected.map((values, i) => ({ ...row, ...values, id: "skip" + i }))), page([]));
    expect(await source.recent(since, today)).toEqual([]);
  });

  it("preserves known closure dates and flags inactive cases without a closure date", async () => {
    const source = fixture(page([
      { ...row, status: "terminated", terminated_on: since, legal_form: "Besloten vennootschap" },
      { ...row, id: "fake2", insolvency_number: "F.00/26/102", status: "annulled", legal_form: "Stichting" },
    ]), page([]));
    expect((await source.recent(since, today)).map(c => c.terminated)).toEqual([since, today]);
  });

  it("uses only the newest report and separates excerpts without loading third-party documents", async () => {
    const source = fixture(docs, { data: {
      id: "new", case: { id: row.id }, sections: [{ heading: "Bedrijfsmiddelen" }],
      values: [{ source: null }, { source: { excerpt: "Drie bestelbussen" } }],
      topics: [{ source: { excerpt: "Drie bestelbussen" } }, { source: { excerpt: "Verkoop gepland" } }],
    } });
    expect(await source.report(item, false)).toBe("Bedrijfsmiddelen.\nDrie bestelbussen.\nVerkoop gepland");
    expect(source.calls.map(url => url.pathname)).toEqual(["/api/v1/cases/fake1/documents", "/api/v1/reports/new"]);
  });

  it("uses page text only with full access and defers incomplete reports", async () => {
    const source = fixture(docs, { data: { id: "new", pages: [{ text: "Wagenpark" }, { text: "in eigendom" }] } },
      docs, new Response(null, { status: 202 }), { data: [docs.data[2]] });
    expect(await source.report(item, true)).toBe("Wagenpark\nin eigendom");
    expect(source.calls[1].pathname).toBe("/api/v1/reports/new/text");
    expect(await source.report(item, true)).toBeNull();
    expect(await source.report(item, true)).toBeNull();
  });

  it("fails closed on malformed paths, inconsistent responses and incomplete pagination", async () => {
    const source = fixture(docs, { data: { id: "wrong", pages: [] } }, page([], 1, 2), page([{ ...row, slug: "../bad" }]));
    await expect(source.report({ ...item, id: "../bad" }, true)).rejects.toThrow("provider_invalid_response");
    await expect(source.report(item, true)).rejects.toThrow("provider_invalid_response");
    await expect(source.recent(since, today)).rejects.toThrow("provider_invalid_response");
    await expect(source.recent(since, today)).rejects.toThrow("provider_invalid_response");
  });

  it("limits response size and hides provider error payloads", async () => {
    const source = fixture(new Response("private diagnostic", { status: 429 }),
      new Response("x".repeat(4 * 1024 * 1024 + 1)));
    await expect(source.recent(since, today)).rejects.toThrow(/^provider_status_429$/);
    await expect(source.recent(since, today)).rejects.toThrow(/^provider_too_large$/);
  });

  it("never silently succeeds when the page budget is exhausted", async () => {
    const source = fixture(...Array.from({ length: 100 }, (_, i) => page([row], i + 1, 101)));
    await expect(source.recent(since, today)).rejects.toThrow("provider_page_limit");
    expect(source.calls.length).toBe(100);
  });
});
