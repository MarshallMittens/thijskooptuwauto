import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ createClient: vi.fn(), verifyOtp: vi.fn(), rpc: vi.fn() }));
vi.mock("@/lib/config/app-url", () => ({ getAppUrl: () => "https://www.example.test" }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));
import { GET, POST } from "./route";

const appUrl = "https://www.example.test";
// Same algorithm as Supabase Auth crypto.GenerateTokenHash, using fictitious inputs.
const token = createHash("sha224").update("dealer@example.test12345678").digest("hex");
const reference = "b".repeat(24);
const callback = (next: string) => `${appUrl}/auth/callback?${new URLSearchParams({ next })}`;
function params(type = "email", next = "/dealer/registreren") {
  return new URLSearchParams({ token_hash: token, type, redirect_to: callback(next) });
}
function post(body = params(), origin: string | null = appUrl) {
  return new Request(`${appUrl}/auth/confirm`, { method: "POST", body, headers: origin === null ? {} : { Origin: origin } });
}

describe("beveiligde e-mailbevestiging", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.createClient.mockResolvedValue({ auth: { verifyOtp: mocks.verifyOtp }, rpc: mocks.rpc });
    mocks.verifyOtp.mockResolvedValue({ data: { session: { access_token: "fictief" } }, error: null });
    mocks.rpc.mockResolvedValue({ error: null });
  });

  it("toont bij openen alleen een bevestigingsknop en verbruikt geen eenmalig token", async () => {
    const response = await GET(new Request(`${appUrl}/auth/confirm?${params()}`));
    const html = await response.text();
    expect(response.status).toBe(200);
    expect(html).toContain('method="post"');
    expect(html).toContain(`action="${appUrl}/auth/confirm"`);
    expect(html).toContain('name="token_hash"');
    expect(html).toContain("E-mailadres bevestigen");
    expect(mocks.createClient).not.toHaveBeenCalled();
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
    expect(response.headers.get("x-robots-tag")).toContain("noindex");
    expect(response.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
  });

  it.each([
    ["recovery", "/wachtwoord-wijzigen", "Nieuw wachtwoord kiezen"],
    ["email", `/mijn-aanvraag/activeren?referentie=${reference}`, "Mijn aanvraag openen"],
  ])("toont de juiste knop voor %s", async (type, next, label) => {
    const response = await GET(new Request(`${appUrl}/auth/confirm?${params(type, next)}`));
    expect(response.status).toBe(200);
    expect(await response.text()).toContain(label);
    expect(mocks.verifyOtp).not.toHaveBeenCalled();
  });

  it.each(["signup", "invite", "email_change", "magiclink", "sms", "onbekend"])("weigert niet ondersteund bevestigingstype %s", async type => {
    const response = await GET(new Request(`${appUrl}/auth/confirm?${params(type)}`));
    expect(response.status).toBe(400);
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it.each(["", "onjuist", "a".repeat(55), "a".repeat(57), "a".repeat(64), "pkce_" + "a".repeat(55), "pkce_" + "a".repeat(57), '<script>alert("x")</script>'])("weigert een ongeldig token zonder het terug te tonen", async value => {
    const query = params(); query.set("token_hash", value);
    const response = await GET(new Request(`${appUrl}/auth/confirm?${query}`));
    expect(response.status).toBe(400);
    expect(await response.text()).not.toContain('<script>');
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it("weigert een landing op een andere origin", async () => {
    const response = await GET(new Request(`https://other.example.test/auth/confirm?${params()}`));
    expect(response.status).toBe(400);
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it.each([null, "null", "https://evil.example.test"])("weigert een POST zonder dezelfde origin: %s", async origin => {
    const response = await POST(post(params(), origin));
    expect(response.status).toBe(403);
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it("weigert een externe redirect vóór tokenverificatie", async () => {
    const query = params(); query.set("redirect_to", "https://evil.example.test/auth/callback?next=/dealer/registreren");
    const response = await POST(post(query));
    expect(response.status).toBe(400);
    expect(mocks.verifyOtp).not.toHaveBeenCalled();
  });

  it("bevestigt een account op POST zonder afhankelijkheid van een PKCE-cookie", async () => {
    const response = await POST(post());
    expect(mocks.verifyOtp).toHaveBeenCalledWith({ token_hash: token, type: "email" });
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe(`${appUrl}/dealer/registreren`);
    expect(response.headers.get("location")).not.toContain(token);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it.each(["email", "recovery"])("accepteert het werkelijke PKCE-tokenformaat voor %s zonder het voorvoegsel te verwijderen", async type => {
    const body = params(type, type === "recovery" ? "/wachtwoord-wijzigen" : "/dealer/registreren");
    body.set("token_hash", `pkce_${token}`);
    const landing = await GET(new Request(`${appUrl}/auth/confirm?${body}`));
    expect(landing.status).toBe(200);
    expect(mocks.verifyOtp).not.toHaveBeenCalled();
    const response = await POST(post(body));
    expect(response.status).toBe(303);
    expect(mocks.verifyOtp).toHaveBeenCalledWith({ token_hash: `pkce_${token}`, type });
  });

  it("stuurt een geverifieerde herstellink naar het wachtwoordformulier", async () => {
    const response = await POST(post(params("recovery", "/wachtwoord-wijzigen")));
    expect(mocks.verifyOtp).toHaveBeenCalledWith({ token_hash: token, type: "recovery" });
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe(`${appUrl}/wachtwoord-wijzigen`);
  });

  it("koppelt een verkopersdossier pas nadat Supabase de e-maillink geverifieerd heeft", async () => {
    const response = await POST(post(params("email", `/mijn-aanvraag/activeren?referentie=${reference}`)));
    expect(mocks.verifyOtp.mock.invocationCallOrder[0]).toBeLessThan(mocks.rpc.mock.invocationCallOrder[0]);
    expect(mocks.rpc).toHaveBeenCalledWith("claim_seller_application", { p_reference: reference });
    expect(response.headers.get("location")).toBe(`${appUrl}/mijn-aanvraag?geverifieerd=1`);
  });

  it("behoudt een geweigerde dossierkoppeling als fout", async () => {
    mocks.rpc.mockResolvedValue({ error: { message: "niet toegestaan" } });
    const response = await POST(post(params("email", `/mijn-aanvraag/activeren?referentie=${reference}`)));
    expect(response.headers.get("location")).toBe(`${appUrl}/mijn-aanvraag?fout=koppelen`);
  });

  it.each([
    { data: { session: null }, error: null },
    { data: { session: null }, error: { code: "otp_expired", message: "private provider detail" } },
  ])("meldt ongeldige of verlopen verificatie zonder sessie of providerinformatie", async result => {
    mocks.verifyOtp.mockResolvedValue(result);
    const response = await POST(post());
    expect(response.status).toBe(400);
    expect(await response.text()).not.toContain("private provider detail");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("toont een tijdelijke storing zonder token of foutdetails te lekken", async () => {
    mocks.verifyOtp.mockRejectedValue(new Error("private auth config"));
    const response = await POST(post());
    const html = await response.text();
    expect(response.status).toBe(503);
    expect(html).toContain("tijdelijk niet worden verwerkt");
    expect(html).not.toContain("private auth config");
    expect(html).not.toContain(token);
  });

  it("weigert ongeldige formulierinhoud zonder verificatie", async () => {
    const response = await POST(new Request(`${appUrl}/auth/confirm`, { method: "POST", headers: { Origin: appUrl, "Content-Type": "application/json" }, body: "{}" }));
    expect(response.status).toBe(400);
    expect(mocks.verifyOtp).not.toHaveBeenCalled();
  });

  it.each(["confirmation", "magic_link", "recovery"])("gebruikt in het %s-template de appbevestiging met ingesloten redirect", template => {
    const html = readFileSync(new URL(`../../../supabase/templates/${template}.html`, import.meta.url), "utf8");
    expect(html).toContain("{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}");
    expect(html).toContain("redirect_to={{ .RedirectTo | urlquery }}");
    expect(html).toContain(`type=${template === "recovery" ? "recovery" : "email"}`);
    expect(html).not.toContain("{{ .ConfirmationURL }}");
  });
});
