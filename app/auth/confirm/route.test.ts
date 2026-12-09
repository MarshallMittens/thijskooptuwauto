import { readFileSync } from "node:fs";
import { createHash, createHmac } from "node:crypto";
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
function post(body = params(), origin: string | null = appUrl, cookie?: string, fetchSite?: string) {
  const headers = new Headers();
  if (origin !== null) headers.set("Origin", origin);
  if (cookie) headers.set("Cookie", cookie);
  if (fetchSite) headers.set("Sec-Fetch-Site", fetchSite);
  return new Request(`${appUrl}/auth/confirm`, { method: "POST", body, headers });
}
async function landingFor(body: URLSearchParams) {
  const response = await GET(new Request(`${appUrl}/auth/confirm?${body}`));
  expect(response.status).toBe(200);
  const challenge = (await response.text()).match(/name="challenge" value="([a-f0-9]{64})"/)?.[1];
  const cookie = response.headers.get("set-cookie")?.split(";")[0];
  expect(challenge).toBeTruthy();
  expect(cookie).toMatch(/^__Host-thijs-auth-confirm=[a-f0-9]{64}$/);
  return { challenge: challenge!, cookie: cookie! };
}
async function confirmedPost(body = params(), origin: string | null = appUrl, fetchSite?: string) {
  const { challenge, cookie } = await landingFor(body);
  const submitted = new URLSearchParams(body);
  submitted.set("challenge", challenge);
  return post(submitted, origin, cookie, fetchSite);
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
    expect(response.headers.get("set-cookie")).toMatch(/HttpOnly/i);
    expect(response.headers.get("set-cookie")).toMatch(/Secure/i);
    expect(response.headers.get("set-cookie")).toMatch(/SameSite=Strict/i);
    expect(response.headers.get("x-robots-tag")).toContain("noindex");
    expect(response.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
  });

  it("toont de juiste knop voor wachtwoordherstel", async () => {
    const response = await GET(new Request(`${appUrl}/auth/confirm?${params("recovery", "/wachtwoord-wijzigen")}`));
    expect(response.status).toBe(200);
    expect(await response.text()).toContain("Nieuw wachtwoord kiezen");
    expect(mocks.verifyOtp).not.toHaveBeenCalled();
  });

  it("weigert oude verkoperslinks zonder een bevestigingsformulier of cookie aan te maken", async () => {
    // The private seller account flow was retired; only dealer signup and recovery remain.
    const response = await GET(new Request(`${appUrl}/auth/confirm?${params("email", `/mijn-aanvraag/activeren?referentie=${reference}`)}`));
    expect(response.status).toBe(400);
    const html = await response.text();
    expect(html).not.toContain('<form');
    expect(html).not.toContain("Mijn aanvraag openen");
    expect(response.headers.get("set-cookie")).toBeNull();
    expect(mocks.createClient).not.toHaveBeenCalled();
    expect(mocks.verifyOtp).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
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

  it.each([null, "null", appUrl, "https://evil.example.test"])("weigert een POST zonder browserbevestiging: %s", async origin => {
    const response = await POST(post(params(), origin));
    expect(response.status).toBe(403);
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it.each([null, "null", appUrl])("accepteert een echte browserbevestiging ook zonder herkomstheader: %s", async origin => {
    const response = await POST(await confirmedPost(params("recovery", "/wachtwoord-wijzigen"), origin, "same-origin"));
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe(`${appUrl}/wachtwoord-wijzigen`);
    expect(mocks.verifyOtp).toHaveBeenCalledExactlyOnceWith({ token_hash: token, type: "recovery" });
  });

  it.each(["https://evil.example.test", "https://sibling.example.test"])("weigert externe origins ook met geldige browserbevestiging: %s", async origin => {
    expect((await POST(await confirmedPost(params(), origin))).status).toBe(403);
    expect(mocks.verifyOtp).not.toHaveBeenCalled();
  });

  it.each(["cross-site", "same-site"])("weigert vreemde browsercontext: %s", async fetchSite => {
    expect((await POST(await confirmedPost(params(), "null", fetchSite))).status).toBe(403);
    expect(mocks.verifyOtp).not.toHaveBeenCalled();
  });

  it("weigert een gekopieerd formulier zonder de bijbehorende browsercookie", async () => {
    const body = params();
    const { challenge } = await landingFor(body);
    body.set("challenge", challenge);
    const response = await POST(post(body, "null"));
    expect(response.status).toBe(403);
    expect(await response.text()).toContain("Open de link opnieuw");
    expect(mocks.verifyOtp).not.toHaveBeenCalled();
  });

  it("weigert een aangepast token, bestemming of bevestigingstype", async () => {
    const body = params();
    const { challenge, cookie } = await landingFor(body);
    body.set("challenge", challenge);
    body.set("token_hash", "a".repeat(56));
    expect((await POST(post(body, "null", cookie))).status).toBe(403);
    body.set("token_hash", token);
    body.set("type", "recovery");
    body.set("redirect_to", callback("/wachtwoord-wijzigen"));
    expect((await POST(post(body, appUrl, cookie))).status).toBe(403);
    expect(mocks.verifyOtp).not.toHaveBeenCalled();
  });

  it("weigert een verkeerde cookie", async () => {
    const body = params();
    const { challenge } = await landingFor(body);
    body.set("challenge", challenge);
    expect((await POST(post(body, appUrl, "__Host-thijs-auth-confirm=" + "a".repeat(64)))).status).toBe(403);
    expect(mocks.verifyOtp).not.toHaveBeenCalled();
  });

  it("weigert een externe redirect vóór tokenverificatie", async () => {
    const query = params(); query.set("redirect_to", "https://evil.example.test/auth/callback?next=/dealer/registreren");
    const response = await POST(post(query));
    expect(response.status).toBe(400);
    expect(mocks.verifyOtp).not.toHaveBeenCalled();
  });

  it("bevestigt een account op POST zonder afhankelijkheid van een PKCE-cookie", async () => {
    const response = await POST(await confirmedPost());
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
    const response = await POST(await confirmedPost(body));
    expect(response.status).toBe(303);
    expect(mocks.verifyOtp).toHaveBeenCalledWith({ token_hash: `pkce_${token}`, type });
  });

  it("stuurt een geverifieerde herstellink naar het wachtwoordformulier", async () => {
    const response = await POST(await confirmedPost(params("recovery", "/wachtwoord-wijzigen")));
    expect(mocks.verifyOtp).toHaveBeenCalledWith({ token_hash: token, type: "recovery" });
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe(`${appUrl}/wachtwoord-wijzigen`);
  });

  it("weigert een rechtstreeks ingestuurd oud verkopersformulier vóór tokenverificatie", async () => {
    const response = await POST(post(params("email", `/mijn-aanvraag/activeren?referentie=${reference}`)));
    expect(response.status).toBe(400);
    expect(response.headers.get("location")).toBeNull();
    expect(mocks.createClient).not.toHaveBeenCalled();
    expect(mocks.verifyOtp).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("heropent de oude verkopersroute ook niet met een geldige browserbevestiging", async () => {
    const { cookie } = await landingFor(params());
    const body = params("email", `/mijn-aanvraag/activeren?referentie=${reference}`);
    const nonce = cookie.slice(cookie.indexOf("=") + 1);
    // Isolate destination validation from the browser-binding guard: this challenge is valid.
    body.set("challenge", createHmac("sha256", nonce).update(JSON.stringify([token, "email", body.get("redirect_to")])).digest("hex"));
    const response = await POST(post(body, appUrl, cookie, "same-origin"));
    expect(response.status).toBe(400);
    expect(response.headers.get("location")).toBeNull();
    expect(mocks.createClient).not.toHaveBeenCalled();
    expect(mocks.verifyOtp).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it.each([
    { data: { session: null }, error: null },
    { data: { session: null }, error: { code: "otp_expired", message: "private provider detail" } },
  ])("meldt ongeldige of verlopen verificatie zonder sessie of providerinformatie", async result => {
    mocks.verifyOtp.mockResolvedValue(result);
    const response = await POST(await confirmedPost());
    expect(response.status).toBe(400);
    expect(await response.text()).not.toContain("private provider detail");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("toont een tijdelijke storing zonder token of foutdetails te lekken", async () => {
    mocks.verifyOtp.mockRejectedValue(new Error("private auth config"));
    const response = await POST(await confirmedPost());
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
