import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { saveTracker } from "./actions";
import { overview } from "./data";
import { FeedList } from "./feed-list";
import TrackerPage from "./page";
import DossierPage from "./[id]/page";

const mocks = vi.hoisted(() => ({ feed: vi.fn(), authorize: vi.fn(), client: vi.fn(), rpc: vi.fn(), revalidate: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/insolvency/geveild", () => ({ loadGeveild: mocks.feed }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));
vi.mock("next/navigation", () => ({ useRouter: () => ({}), notFound: () => { throw new Error("not_found"); } }));
vi.mock("@/lib/auth/dal", () => ({ requireAdminRole: mocks.authorize }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.client }));
vi.mock("@/components/portal/portal-header", () => ({ PortalHeader: () => null }));
vi.mock("@/lib/insolvency/sync", () => ({ trackerConfig: () => ({ enabled: false, full: false, mail: false }) }));

const id = "10000000-0000-4000-8000-000000000011";
const example = {
  company: "Demo Koeriers B.V.", url: "https://geveild.com/faillissement/demo-koeriers/", city: "Voorbeelddam",
  province: "", house: "", date: "2099-12-19", branch: "", category: "", lots: 6, status: "veiling-loopt",
};
const bid = { task: "event", kind: "bid", id, request_id: "10000000-0000-4000-8000-000000000051", amount: "2010,05", note: "Twee eigen voertuigen" };
function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [k,v] of Object.entries(values)) data.set(k, v);
  return data;
}

describe("afgeschermd beheer", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("INSOLVENCY_PREVIEW_DB", "false");
    mocks.feed.mockResolvedValue({ items: [example], updated: "2026-12-17T06:00:00Z" });
    mocks.client.mockResolvedValue({ rpc: mocks.rpc });
  });
  afterEach(() => { vi.unstubAllEnvs(); });

  it("controleert ook in de preview het beheerdersrecht voor iedere lees- en schrijfactie", async () => {
    mocks.authorize.mockRejectedValue(new Error("denied"));
    await expect(overview()).rejects.toThrow("denied");
    await expect(DossierPage({ params: Promise.resolve({ id }) })).rejects.toThrow("denied");
    await expect(saveTracker(form(bid))).rejects.toThrow("denied");
    expect(mocks.client).not.toHaveBeenCalled();
    expect(mocks.feed).not.toHaveBeenCalled();
  });

  it("toont de testdossiers alleen-lezen zonder databasecontact", async () => {
    const html = renderToStaticMarkup(await TrackerPage({ searchParams: Promise.resolve({}) }));
    expect(html).toContain("Testomgeving");
    expect(html).toContain("Demo Koeriers B.V.");
    expect(html).toContain("Veiling loopt");
    expect(html).toContain('Voertuigveilingen <span class="tabular-nums">0</span>');
    expect(html).toContain("Veilingdatum");
    expect(html).toContain("6 kavels");
    expect(html).toContain('href="https://geveild.com/faillissementen/"');
    expect(html).toContain("Volgen");
    expect(html).toContain("Mijn dossiers");
    const detail = renderToStaticMarkup(await DossierPage({ params: Promise.resolve({ id }) }));
    expect(detail).toContain("Voorbeeldcurator");
    expect(detail).toContain("fieldset disabled");
    expect(detail).toContain("bestelbussen");
    expect((await saveTracker(form(bid))).error).toContain("alleen-lezen");
    expect(mocks.client).not.toHaveBeenCalled();
  });

  it("opent via de dagmail direct de voertuigveilingen na de rolcontrole", async () => {
    mocks.feed.mockResolvedValue({ items: [example, { ...example, company: "Demo Mobiliteit", branch: "autos",
      url: "https://geveild.com/faillissement/demo-mobiliteit/" }], updated: new Date().toISOString() });
    const html = renderToStaticMarkup(await TrackerPage({ searchParams: Promise.resolve({ filter: "voertuigen" }) }));
    expect(mocks.authorize).toHaveBeenCalledOnce();
    expect(html).toContain("Demo Mobiliteit");
    expect(html).not.toContain(example.company);
  });

  it("houdt dossiers bereikbaar bij een storing bij de bron", async () => {
    mocks.feed.mockRejectedValue(new Error("provider_timeout"));
    const html = renderToStaticMarkup(await TrackerPage({ searchParams: Promise.resolve({}) }));
    expect(html).toContain("tijdelijk onbereikbaar");
    expect(html).toContain("Mijn dossiers");
    expect(html).not.toContain("provider_timeout");
  });

  it("volgt uitsluitend een actuele melding met de velden van de bron", async () => {
    vi.stubEnv("VERCEL_ENV", "development");
    const lookup = vi.fn().mockResolvedValue({ data: null, error: null });
    const insert = vi.fn().mockReturnValue({ select: () => ({ single: async () => ({ data: { id }, error: null }) }) });
    mocks.client.mockResolvedValue({ from: () => ({ select: () => ({ eq: () => ({ maybeSingle: lookup }) }), insert }) });
    const data = form({ task: "follow", source_url: example.url, company: "Browserwaarde", ownership: "owned", declared_on: example.date });
    await expect(saveTracker(data)).resolves.toEqual({ dossier: id });
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({
      company: example.company, case_number: null, declared_on: null, source_url: example.url, ownership_hint: "unknown",
    }));
    expect(insert.mock.calls[0][0]).not.toHaveProperty("ownership");
    lookup.mockResolvedValueOnce({ data: { id }, error: null });
    await expect(saveTracker(data)).resolves.toEqual({ dossier: id });
    expect(insert).toHaveBeenCalledTimes(1);
    mocks.feed.mockResolvedValueOnce({ items: [{ ...example, status: "uitgesproken", date: "2025-01-01" }] });
    await saveTracker(data);
    expect(insert).toHaveBeenLastCalledWith(expect.objectContaining({ declared_on: "2025-01-01" }));
    mocks.feed.mockResolvedValueOnce({ items: [{ ...example, status: "geveild" }] });
    expect((await saveTracker(data)).error).toBeTruthy();
    expect((await saveTracker(form({ task: "follow", source_url: "https://geveild.com/faillissement/verzonnen/" }))).error).toBeTruthy();
    expect(insert).toHaveBeenCalledTimes(2);
  });

  it("toont de rechtstreeks gekoppelde bestelbus bij een gemengde veiling", () => {
    const url = "https://geveild.com/kavel/mercedes-benz-sprinter-123/";
    const item = { ...example, status: "veiling-loopt" as const, branch: "magazijn", category: "heftrucks-en-magazijn",
      vehicleLots: [{ id, label: "Mercedes-Benz Sprinter", url }] };
    const html = renderToStaticMarkup(<FeedList feed={{ updated: "2026-12-17T09:00:00Z", items: [item] }}
      rows={[]} today="2026-12-17" canFollow startWithVehicles />);
    expect(html).toContain('Voertuigveilingen <span class="tabular-nums">1</span>');
    expect(html).toContain("Mercedes-Benz Sprinter");
    expect(html).toContain('href="' + url + '"');
  });

  it("controleert een kavel tegen de juiste lopende veiling en stuurt uitsluitend de bronvelden naar opslag", async () => {
    vi.stubEnv("VERCEL_ENV", "development");
    const insert = vi.fn().mockResolvedValue({ error: null });
    const update = vi.fn().mockReturnValue({ eq: () => ({ select: () => ({ single: async () => ({ error: null }) }) }) });
    mocks.client.mockResolvedValue({ from: () => ({ insert, update }) });
    const data = { source_url: example.url, auction_date: example.date, lot_url: "https://geveild.com/kavel/ford-transit-123/" };
    const entry = { task: "lot", verified: "yes", ...data };
    for (const invalid of [{ verified: "" }, { lot_url: "https://example.test/ford-transit" }, { auction_date: "2099-12-18" }]) {
      expect((await saveTracker(form({ ...entry, ...invalid }))).error).toBeTruthy();
    }
    mocks.feed.mockResolvedValueOnce({ items: [{ ...example, status: "geveild" }] });
    expect((await saveTracker(form(entry))).error).toBeTruthy();
    expect(insert).not.toHaveBeenCalled();
    expect((await saveTracker(form({ ...entry, hidden: "true" }))).success).toBe(true);
    expect(insert).toHaveBeenCalledWith(data);
    expect((await saveTracker(form({ task: "hideLot", id }))).success).toBe(true);
    expect(update).toHaveBeenCalledWith({ hidden: true });
  });

  it("weigert ongeldige bedragen en schrijft in centen via de transactie", async () => {
    vi.stubEnv("VERCEL_ENV", "development");
    mocks.rpc.mockResolvedValue({ error: null });
    expect((await saveTracker(form({ ...bid, amount: "1.000,00" }))).error).toBeTruthy();
    expect(mocks.rpc).not.toHaveBeenCalled();
    await saveTracker(form({ ...bid, created_by: "fake", ownership: "owned" }));
    expect(mocks.rpc).toHaveBeenCalledWith("log_insolvency_event", {
      p_case_id: id, p_kind: "bid", p_request_id: bid.request_id, p_amount_cents: 201005, p_note: bid.note,
    });
    expect(mocks.revalidate).toHaveBeenCalledWith("/beheer/faillissementen/[id]", "page");
  });
});
