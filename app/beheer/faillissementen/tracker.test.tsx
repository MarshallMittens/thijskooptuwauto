import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { saveTracker } from "./actions";
import { overview } from "./data";
import TrackerPage from "./page";
import DossierPage from "./[id]/page";

const mocks = vi.hoisted(() => ({ authorize: vi.fn(), client: vi.fn(), rpc: vi.fn(), revalidate: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));
vi.mock("next/navigation", () => ({ useRouter: () => ({}), notFound: () => { throw new Error("not_found"); } }));
vi.mock("@/lib/auth/dal", () => ({ requireAdminRole: mocks.authorize }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.client }));
vi.mock("@/components/portal/portal-header", () => ({ PortalHeader: () => null }));
vi.mock("@/lib/insolvency/sync", () => ({ trackerConfig: () => ({ enabled: false, full: false, mail: false }) }));

const id = "10000000-0000-4000-8000-000000000011";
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
    mocks.client.mockResolvedValue({ rpc: mocks.rpc });
  });
  afterEach(() => { vi.unstubAllEnvs(); });

  it("controleert ook in de preview het beheerdersrecht voor iedere lees- en schrijfactie", async () => {
    mocks.authorize.mockRejectedValue(new Error("denied"));
    await expect(overview()).rejects.toThrow("denied");
    await expect(DossierPage({ params: Promise.resolve({ id }) })).rejects.toThrow("denied");
    await expect(saveTracker(form(bid))).rejects.toThrow("denied");
    expect(mocks.client).not.toHaveBeenCalled();
  });

  it("toont de testdossiers alleen-lezen zonder databasecontact", async () => {
    const html = renderToStaticMarkup(await TrackerPage());
    expect(html).toContain("Testomgeving met fictieve gegevens");
    expect(html).toContain("Voorbeeld Koeriers B.V.");
    expect(html).toContain("Verkoopsignaal");
    expect(html).toContain("Alleen lease");
    const detail = renderToStaticMarkup(await DossierPage({ params: Promise.resolve({ id }) }));
    expect(detail).toContain("Voorbeeldcurator");
    expect(detail).toContain("fieldset disabled");
    expect(detail).toContain("bestelbussen");
    expect((await saveTracker(form(bid))).error).toContain("alleen-lezen");
    expect(mocks.client).not.toHaveBeenCalled();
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
