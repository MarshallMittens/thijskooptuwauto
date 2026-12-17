import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createClient } from "@supabase/supabase-js";
import { runTracker } from "./sync";

const mocks = vi.hoisted(() => ({ send: vi.fn(), recent: vi.fn(), report: vi.fn(), db: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: mocks.db }));
vi.mock("./provider", () => ({ createProvider: () => ({ recent: mocks.recent, report: mocks.report }) }));
vi.mock("@/lib/config/app-url", () => ({ getAppUrl: () => "https://example.test" }));
vi.mock("@/lib/email/resend", () => ({ sendResendEmail: mocks.send, waitForResendSlot: async () => {} }));
vi.mock("@/lib/env", () => ({ getOperationsConfig: () => ({ deliveryStartedAt: "2026-01-01T00:00:00Z", resendFromEmail: "test@example.test" }) }));

const company = "Voorbeeld Bouwbedrijf B.V.";
const source = { id: "fake", number: "F.00/26/1", name: company, city: null, sbi: null, curator: { slug: "fictief", name: "Testcurator" },
  url: "https://example.test/dossier", declared: "2026-12-01", terminated: null, lastReport: null, reportCount: 0 };
type Entry = Record<string, unknown>;

// Use the Supabase client's actual PostgREST requests against a private in-memory fixture.
function setup(busy = false) {
  const cases: Entry[] = [], sync: Entry = { last_success: null };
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
      if (table === "insolvency_scans") return Response.json([]);
      if (table === "application_alert_recipients") return Response.json([{ enabled: true }]);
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
  return { cases, sync, endpoints };
}

describe("dagcontrole met vervangende databron en maildienst", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("INSOLVENCY_API_KEY", "fixture");
    vi.stubEnv("INSOLVENCY_IMPORT_ENABLED", "true");
    vi.stubEnv("INSOLVENCY_DIGEST_ENABLED", "true");
    vi.stubEnv("OUTBOX_DELIVERY_ENABLED", "true");
    mocks.recent.mockResolvedValue([source]);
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
    expect(sync).toMatchObject({ last_success: null, error_code: "provider_status_429" });
    expect(sync.locked_until).toBe(sync.last_attempt);
    expect(mocks.send).not.toHaveBeenCalled();
  });
});
