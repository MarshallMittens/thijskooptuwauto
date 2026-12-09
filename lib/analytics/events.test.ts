import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type TestBrowser = {
  gtag?: ReturnType<typeof vi.fn>;
  dataLayer: unknown[];
  location: { hostname: string; origin: string; href: string };
  sessionStorage: { getItem: (key: string) => string | null; setItem: (key: string, value: string) => void };
};

let browser: TestBrowser;
const destination = "G-28J293WH3D";
const publicMetadata = { send_to: destination, page_location: "https://www.thijskooptuwauto.nl/auto-aanmelden", page_referrer: "https://www.example.test/" };

beforeEach(() => {
  vi.resetModules();
  const values = new Map<string, string>();
  browser = {
    gtag: vi.fn(), dataLayer: [{ event: "gtm.js" }],
    location: { hostname: "www.thijskooptuwauto.nl", origin: "https://www.thijskooptuwauto.nl", href: "https://www.thijskooptuwauto.nl/auto-aanmelden?kenteken=12AB34&email=private@example.test#secret" },
    sessionStorage: { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => { values.set(key, value); } },
  };
  vi.stubGlobal("window", browser);
  vi.stubGlobal("document", { referrer: "https://www.example.test/private-name?token=secret&email=private@example.test" });
});

afterEach(() => vi.unstubAllGlobals());

describe("business analytics events", () => {
  it("deduplicates starts, each reached step and completions per attempt without collapsing a new application", async () => {
    const analytics = await import("./events");
    for (let duplicate = 0; duplicate < 2; duplicate += 1) {
      analytics.trackTaxatieStart("attempt-a");
      analytics.trackTaxatieStep("attempt-a", 1);
      analytics.trackTaxatieStep("attempt-a", 2);
      analytics.trackTaxatieComplete("attempt-a");
    }
    analytics.trackTaxatieComplete("attempt-b");
    expect(browser.gtag?.mock.calls).toEqual([
      ["event", "taxatie_start", { site_section: "publiek", ...publicMetadata }],
      ["event", "taxatie_step", { step_number: 1, step_name: "kenteken", site_section: "publiek", ...publicMetadata }],
      ["event", "taxatie_step", { step_number: 2, step_name: "voertuig", site_section: "publiek", ...publicMetadata }],
      ["event", "generate_lead", { lead_type: "taxatie", site_section: "publiek", ...publicMetadata }],
      ["event", "generate_lead", { lead_type: "taxatie", site_section: "publiek", ...publicMetadata }],
    ]);
  });

  it("preserves deduplication after module reload and never forwards private keys or URL values", async () => {
    const privateAttempt = "private-reference-12AB34-person@example.test";
    const privateReceipt = "private-company-receipt";
    let analytics = await import("./events");
    analytics.trackTaxatieComplete(privateAttempt);
    analytics.trackDealerRegistrationComplete(privateReceipt);
    vi.resetModules();
    analytics = await import("./events");
    analytics.trackTaxatieComplete(privateAttempt);
    analytics.trackDealerRegistrationComplete(privateReceipt);
    expect(browser.gtag?.mock.calls).toEqual([
      ["event", "generate_lead", { lead_type: "taxatie", site_section: "publiek", ...publicMetadata }],
      ["event", "dealer_registration_complete", { site_section: "dealer", ...publicMetadata, page_location: "https://www.thijskooptuwauto.nl/dealer/registreren" }],
    ]);
    expect(JSON.stringify(browser.gtag?.mock.calls)).not.toMatch(/private|12AB34|person@|secret|kenteken=|token=/);
  });

  it("does not depend on session storage permission and still deduplicates in memory", async () => {
    Object.defineProperty(browser, "sessionStorage", { get() { throw new Error("Storage denied"); } });
    const analytics = await import("./events");
    expect(() => {
      analytics.trackTaxatieComplete("attempt-a");
      analytics.trackTaxatieComplete("attempt-a");
      analytics.trackDealerRegistrationComplete("receipt-a");
      analytics.trackDealerRegistrationComplete("receipt-a");
    }).not.toThrow();
    expect(browser.gtag).toHaveBeenCalledTimes(2);
  });

  it("contains tag failures and permits a later retry after the tag recovers", async () => {
    browser.gtag?.mockImplementation(() => { throw new Error("Tracking unavailable"); });
    const analytics = await import("./events");
    expect(() => analytics.trackTaxatieComplete("attempt-a")).not.toThrow();
    browser.gtag = vi.fn();
    analytics.trackTaxatieComplete("attempt-a");
    expect(browser.gtag).toHaveBeenCalledExactlyOnceWith("event", "generate_lead", { lead_type: "taxatie", site_section: "publiek", ...publicMetadata });
  });

  it("only sends allowlisted steps and technical error stages, without error details", async () => {
    const analytics = await import("./events");
    for (const step of [-1, 0, 7, 2.5, NaN, Infinity]) analytics.trackTaxatieStep("attempt-a", step);
    analytics.trackTaxatieStep("", 1);
    analytics.trackTaxatieError("person@example.test" as Parameters<typeof analytics.trackTaxatieError>[0]);
    expect(browser.gtag).not.toHaveBeenCalled();
    analytics.trackTaxatieStep("attempt-a", 6);
    analytics.trackTaxatieError("foto_uploaden");
    expect(browser.gtag?.mock.calls).toEqual([
      ["event", "taxatie_step", { step_number: 6, step_name: "bevestigen", site_section: "publiek", ...publicMetadata }],
      ["event", "taxatie_error", { error_stage: "foto_uploaden", site_section: "publiek", ...publicMetadata }],
    ]);
  });

  it("does not emit any completion merely by loading the module or starting a form", async () => {
    const analytics = await import("./events");
    expect(browser.gtag).not.toHaveBeenCalled();
    analytics.trackTaxatieStart("attempt-a");
    analytics.trackTaxatieError("aanvraag_opslaan");
    expect(browser.gtag?.mock.calls.map((call) => call[1])).toEqual(["taxatie_start", "taxatie_error"]);
  });

  it("does not add object events, scripts, configuration or pageviews alongside the existing tag", async () => {
    const queue = browser.dataLayer;
    const analytics = await import("./events");
    analytics.trackTaxatieStart("attempt-a");
    expect(browser.dataLayer).toBe(queue);
    expect(browser.dataLayer).toEqual([{ event: "gtm.js" }]);
    expect(browser.gtag?.mock.calls.map((call) => call.slice(0, 2))).toEqual([["event", "taxatie_start"]]);
  });

  it.each(["localhost", "127.0.0.1", "thijskooptuwauto-preview.vercel.app", "unrelated.example.test"])("does not send live events from development or preview host %s", async (hostname) => {
    browser.location.hostname = hostname;
    const analytics = await import("./events");
    analytics.trackTaxatieComplete("attempt-a");
    analytics.trackDealerRegistrationComplete("receipt-a");
    analytics.trackTaxatieError("aanvraag_opslaan");
    expect(browser.gtag).not.toHaveBeenCalled();
  });

  it("is harmless when the existing tag is unavailable or during server rendering", async () => {
    const analytics = await import("./events");
    browser.gtag = undefined;
    expect(() => analytics.trackTaxatieComplete("attempt-a")).not.toThrow();
    browser.gtag = vi.fn();
    analytics.trackTaxatieComplete("attempt-a");
    expect(browser.gtag).toHaveBeenCalledOnce();
    vi.stubGlobal("window", undefined);
    expect(() => {
      analytics.trackTaxatieStart("attempt-b");
      analytics.trackTaxatieComplete("attempt-b");
      analytics.trackDealerRegistrationComplete("receipt-b");
      analytics.trackTaxatieError("aanvraag_opslaan");
    }).not.toThrow();
    expect(browser.gtag).toHaveBeenCalledOnce();
  });

  it.each(["", "not a URL", "javascript:alert(1)", "data:text/plain,private"])("does not forward an invalid or non-web referrer: %s", async (referrer) => {
    vi.stubGlobal("document", { referrer });
    const analytics = await import("./events");
    analytics.trackTaxatieComplete("attempt-a");
    expect(browser.gtag).toHaveBeenCalledWith("event", "generate_lead", expect.objectContaining({ page_referrer: "" }));
  });
});
