import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createClient } from "@supabase/supabase-js";
import { runTracker } from "./sync";

const mocks = vi.hoisted(() => ({ send: vi.fn(), recent: vi.fn(), report: vi.fn(), db: vi.fn(), feed: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: mocks.db }));
vi.mock("./provider", () => ({ createProvider: () => ({ recent: mocks.recent, report: mocks.report }) }));
vi.mock("./geveild", () => ({ loadGeveild: mocks.feed }));
vi.mock("@/lib/config/app-url", () => ({ getAppUrl: () => "https://example.test" }));
vi.mock("@/lib/email/resend", () => ({ sendResendEmail: mocks.send, waitForResendSlot: async () => {} }));
vi.mock("@/lib/env", () => ({ getOperationsConfig: () => ({ deliveryStartedAt: "2026-01-01T00:00:00Z", resendFromEmail: "test@example.test" }) }));

const company = "Voorbeeld Bouwbedrijf B.V.";
const listing = {
  company: "Fictief Koeriers B.V.", url: "https://geveild.com/faillissement/voorbeeld/",
  city: "", province: "", branch: "autos", category: "autos-en-voertuigen",
  status: "veiling-loopt", date: "2099-12-31", lots: 12, house: "Testveiling",
};
const source = { id: "fake", number: "F.00/26/1", name: company, city: null, sbi: null, curator: { slug: "fictief", name: "Testcurator" },
  url: "https://example.test/dossier", declared: "2026-12-01", terminated: null, lastReport: null, reportCount: 0 };
type Entry = Record<string, unknown>;

// Use the Supabase client's actual PostgREST requests against a private in-memory fixture.
function setup(busy = false, recipientEnabled = true) {
  const cases: Entry[] = [], sync: Entry = { last_success: null };
  const scans: { key: string }[] = [];
  const lots: Entry[] = [];
  const endpoints: string[] = [];
  const db = createClient("https://example.test", "test", { auth: { persistSession: false }, global: {
    fetch: async (target, options) => {
      const url = new URL(String(target)), table = url.pathname.split("/").pop();
      const body = options?.body ? JSON.parse(String(options.body)) : null;
      endpoints.push(String(table));
      if (table === "insolvency_sync") {
        Object.assign(sync, body);
        return Response.json(busy ? [] : url.searchParams.has("locked_until") && url.searchParams.get("select") === "*" ? [sync] : sync);
      }
      if (table === "prune_insolvency_data") return new Response(null, { status: 204 });
      if (table === "insolvency_vehicle_lots") {
        if (options?.method === "DELETE") return new Response(null, { status: 204 });
        return Response.json(lots);
      }
      if (table === "insolvency_scans") {
        if (options?.method === "POST") scans.push(...body);
        return Response.json(scans.filter(s => url.searchParams.get("key")?.includes(s.key)));
      }
      if (table === "application_alert_recipients") return Response.json(recipientEnabled ? [{ enabled: true }] : []);
      if (table === "insolvency_curators") return Response.json({ id: "curator" });
      if (table === "insolvency_cases") {
        if (options?.method === "POST") cases.push({ ...body, id: "new", stage: "new", ownership: "unknown", revision: 1 });
        if (options?.method === "PATCH") Object.assign(cases[0], body);
        if (url.searchParams.get("select") === "id") return Response.json([{ id: "new" }]);
        return Response.json(url.searchParams.has("mailed_at") ? cases.filter(r => !r.mailed_at) : cases);
      }
      throw new Error("Onverwachte query");
    },
  } });
  mocks.db.mockReturnValue(db);
  return { cases, sync, endpoints, scans, lots };
}

describe("dagcontrole met vervangende databron en maildienst", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("INSOLVENCY_API_KEY", "fixture");
    vi.stubEnv("INSOLVENCY_IMPORT_ENABLED", "true");
    vi.stubEnv("INSOLVENCY_DIGEST_ENABLED", "true");
    vi.stubEnv("INSOLVENCY_VEHICLE_ALERTS_ENABLED", "false");
    vi.stubEnv("OUTBOX_DELIVERY_ENABLED", "true");
    mocks.recent.mockResolvedValue([source]);
    mocks.feed.mockResolvedValue({ updated: new Date().toISOString(), items: [{ ...listing, status: "uitgesproken" }] });
  });
  afterEach(() => { vi.unstubAllEnvs(); });

  it("raakt in preview geen database of bron en respecteert de exclusieve taak", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    expect(await runTracker()).toEqual({ disabled: true });
    expect(mocks.db).not.toHaveBeenCalled();
    vi.stubEnv("VERCEL_ENV", "production");
    setup(true);
    expect(await runTracker()).toEqual({ busy: true });
    expect(mocks.recent).not.toHaveBeenCalled();
    expect(mocks.feed).not.toHaveBeenCalled();
  });
  it("maakt één kandidaat, beschermt een gekozen curator en mailt bij herhaling geen duplicaat", async () => {
    const { cases, endpoints } = setup();
    await runTracker();
    expect(cases).toHaveLength(1);
    expect(cases[0]).toMatchObject({ company, curator_id: "curator", score: 25 });
    Object.assign(cases[0], { curator_id: "own", curator_manual: true });
    await runTracker();
    expect(cases).toHaveLength(1);
    expect(cases[0].curator_id).toBe("own");
    expect(endpoints.filter(t => t === "insolvency_curators")).toHaveLength(1);
    expect(mocks.send).toHaveBeenCalledOnce();
    const mail = mocks.send.mock.calls[0][2];
    expect(mail.to).toEqual(["info@thijskooptuwauto.nl"]);
    expect(mail.text).toContain("/beheer/faillissementen");
    expect(JSON.stringify(mail)).not.toContain(company);
  });
  it("meldt bij een bronstoring geen lege succesvolle dag", async () => {
    const { sync } = setup();
    mocks.recent.mockRejectedValue(new Error("provider_status_429"));
    await expect(runTracker()).rejects.toThrow("tracker_failed");
    expect(sync).toMatchObject({ last_success: null, error_code: "provider_status_429", geveild_failed: false });
    expect(sync.geveild_feed).toBeTruthy();
    expect(sync.locked_until).toBe(sync.last_attempt);
    expect(mocks.send).not.toHaveBeenCalled();
  });
  it("volgt de gratis bron zonder API-sleutel en verstuurt alleen nieuwe lopende kansen", async () => {
    vi.stubEnv("INSOLVENCY_API_KEY", "");
    vi.stubEnv("INSOLVENCY_IMPORT_ENABLED", "false");
    const { sync, endpoints, scans } = setup();
    const feed = { updated: new Date().toISOString(), items: [
      listing,
      { ...listing, url: listing.url + "oud/", status: "geveild" },
      { ...listing, url: listing.url + "nieuw/", status: "uitgesproken" },
      { ...listing, url: listing.url + "zonder/", company: "Testkantoor", branch: "", category: "" },
    ] };
    mocks.feed.mockResolvedValue(feed);
    expect(await runTracker()).toMatchObject({ disabled: false, geveild: 4 });
    await runTracker();
    expect(sync).toMatchObject({ geveild_feed: feed, geveild_failed: false });
    expect(sync.geveild_checked_at).toBeTruthy();
    expect(mocks.recent).not.toHaveBeenCalled();
    expect(endpoints).not.toContain("insolvency_cases");
    expect(mocks.send).toHaveBeenCalledOnce();
    expect(scans).toHaveLength(1);
    expect(scans[0].key).toMatch(/^[a-f0-9]{64}$/);
    const mail = mocks.send.mock.calls[0][2];
    expect(mail.text).toContain("Geveild.com (1)");
    expect(mail.text).toContain("https://geveild.com/faillissementen/");
    expect(mail.text).not.toContain(listing.company);
    expect(mail.text).not.toContain(listing.url);
  });
  it("bewaart de eerdere momentopname maximaal 48 uur en laat de andere bron onafhankelijk werken", async () => {
    const { sync, cases } = setup();
    const recent = new Date(Date.now() - 3600_000).toISOString();
    const previous = { updated: recent, items: [listing] };
    Object.assign(sync, { geveild_checked_at: recent, geveild_feed: previous });
    mocks.feed.mockRejectedValue(new Error("provider_status_503"));
    await expect(runTracker()).rejects.toThrow("tracker_failed");
    expect(sync).toMatchObject({ geveild_feed: previous, geveild_failed: true, geveild_checked_at: recent, error_code: null });
    expect(sync.last_success).toBeTruthy();
    expect(cases).toHaveLength(1);
    expect(mocks.send.mock.calls[0][2].text).not.toContain("Geveild.com");
    sync.geveild_checked_at = new Date(Date.now() - 49 * 3600_000).toISOString();
    await expect(runTracker()).rejects.toThrow("tracker_failed");
    expect(sync.geveild_feed).toBeNull();
    expect(sync.locked_until).toBe(sync.last_attempt);
  });
  it("bundelt beide bronnen en markeert alleen een bevestigde mail als verstuurd", async () => {
    const { sync, scans } = setup();
    mocks.feed.mockResolvedValue({ updated: new Date().toISOString(), items: [listing] });
    mocks.send.mockRejectedValueOnce(new Error("mail failed"));
    await expect(runTracker()).rejects.toThrow("tracker_failed");
    expect(sync.notify_error).toBe(true);
    expect(scans).toHaveLength(0);
    await runTracker();
    expect(sync.notify_error).toBe(false);
    expect(mocks.send).toHaveBeenCalledTimes(2);
    expect(mocks.send.mock.calls[0][1]).toBe(mocks.send.mock.calls[1][1]);
    expect(mocks.send.mock.calls[1][2].text).toContain("Geveild.com");
    expect(mocks.send.mock.calls[1][2].text).toContain("Faillissement.app");
    expect(scans).toHaveLength(1);
  });
  it("mailt alleen de filter Voertuigveilingen, bundelt nieuwe treffers en slaat herhalingen over", async () => {
    vi.stubEnv("INSOLVENCY_VEHICLE_ALERTS_ENABLED", "true");
    vi.stubEnv("INSOLVENCY_IMPORT_ENABLED", "false");
    vi.stubEnv("INSOLVENCY_DIGEST_ENABLED", "false");
    const { scans } = setup();
    const updated = new Date().toISOString();
    const other = { ...listing, branch: "bouw", category: "bouw-en-grondverzet" };
    const second = { ...listing, branch: "", url: "https://geveild.com/faillissement/voorbeeld-twee/" };
    mocks.feed.mockResolvedValueOnce({ updated, items: [
      other, { ...listing, status: "uitgesproken" }, { ...listing, status: "geveild" },
      { ...listing, date: "2020-01-01" },
    ] });
    expect(await runTracker()).toMatchObject({ mail: "idle" });
    expect(mocks.send).not.toHaveBeenCalled();
    mocks.feed.mockResolvedValue({ updated, items: [{ ...listing, category: "" }, second] });
    expect(await runTracker()).toMatchObject({ mail: "sent" });
    expect(await runTracker()).toMatchObject({ mail: "idle" });
    expect(mocks.send).toHaveBeenCalledOnce();
    expect(scans).toHaveLength(2);
    const mail = mocks.send.mock.calls[0][2];
    expect(mail.to).toEqual(["info@thijskooptuwauto.nl"]);
    expect(mail.subject).toContain("2 nieuwe voertuigveilingen");
    expect(mail.text).toContain("https://example.test/beheer/faillissementen?filter=voertuigen");
    expect(mail.text).not.toContain(listing.company);
    expect(mail.text).not.toContain(listing.url);
    mocks.feed.mockResolvedValue({ updated, items: [listing, second, { ...listing, url: "https://geveild.com/faillissement/derde/" }] });
    await runTracker();
    expect(mocks.send.mock.calls[1][2].subject).toContain("1 nieuwe voertuigveiling");
    expect(scans).toHaveLength(3);
  });
  it("stuurt bij de voertuigfilter geen losse dossiers, ook niet bij een storing of dubbele configuratie", async () => {
    vi.stubEnv("INSOLVENCY_VEHICLE_ALERTS_ENABLED", "true");
    const { cases } = setup();
    await runTracker();
    expect(cases).toHaveLength(1);
    mocks.feed.mockRejectedValueOnce(new Error("provider_timeout"));
    await expect(runTracker()).rejects.toThrow("tracker_failed");
    expect(mocks.send).not.toHaveBeenCalled();
  });
  it("respecteert de bezorgschakelaar en een uitgeschakelde ontvanger bij voertuigveilingen", async () => {
    vi.stubEnv("INSOLVENCY_VEHICLE_ALERTS_ENABLED", "true");
    vi.stubEnv("OUTBOX_DELIVERY_ENABLED", "false");
    const { scans, sync } = setup(false, false);
    mocks.feed.mockResolvedValue({ updated: new Date().toISOString(), items: [listing] });
    expect(await runTracker()).toMatchObject({ mail: "disabled" });
    vi.stubEnv("OUTBOX_DELIVERY_ENABLED", "true");
    await expect(runTracker()).rejects.toThrow("tracker_failed");
    expect(sync.notify_error).toBe(true);
    expect(mocks.send).not.toHaveBeenCalled();
    expect(scans).toHaveLength(0);
  });
  it("mailt een gemengde veiling zodra de eerste voertuigkavel bekend is, ook buiten de voertuigrubriek", async () => {
    vi.stubEnv("INSOLVENCY_VEHICLE_ALERTS_ENABLED", "true");
    vi.stubEnv("INSOLVENCY_IMPORT_ENABLED", "false");
    const { lots, scans } = setup();
    const mixed = { ...listing, branch: "magazijn", category: "heftrucks-en-magazijn" };
    mocks.feed.mockResolvedValue({ updated: new Date().toISOString(), items: [mixed] });
    expect(await runTracker()).toMatchObject({ mail: "idle" });
    const proof = { id: "a", source_url: listing.url, auction_date: listing.date, hidden: false,
      lot_url: "https://geveild.com/kavel/mercedes-benz-sprinter-bestelbus-123/" };
    lots.push({ ...proof, hidden: true });
    expect(await runTracker()).toMatchObject({ mail: "idle" });
    lots[0] = proof;
    expect(await runTracker()).toMatchObject({ mail: "sent" });
    lots.push({ ...proof, id: "b", lot_url: "https://geveild.com/kavel/ford-transit-456/" });
    expect(await runTracker()).toMatchObject({ mail: "idle" });
    expect(mocks.send).toHaveBeenCalledOnce();
    expect(mocks.send.mock.calls[0][2].subject).toContain("1 nieuwe voertuigveiling");
    expect(mocks.send.mock.calls[0][2].text).not.toContain(proof.lot_url);
    expect(scans).toHaveLength(1);
  });
  it("verwerkt de gratis bron ook met uitgeschakelde dagmail", async () => {
    vi.stubEnv("INSOLVENCY_DIGEST_ENABLED", "false");
    const { sync } = setup();
    mocks.feed.mockResolvedValue({ updated: new Date().toISOString(), items: [listing] });
    await runTracker();
    expect(sync.geveild_failed).toBe(false);
    expect(mocks.send).not.toHaveBeenCalled();
  });
});
