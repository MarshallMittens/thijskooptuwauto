import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ createClient: vi.fn(), signUp: vi.fn(), resetPasswordForEmail: vi.fn(), redirect: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("@/lib/auth/dal", () => ({ getAccessContext: vi.fn(), requireUser: vi.fn() }));
vi.mock("@/lib/config/app-url", () => ({ getAppUrl: () => "https://www.example.test" }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));
import { requestPasswordReset, signUpDealer } from "@/app/auth/actions";

function form(email = "dealer@example.test") {
  const value = new FormData();
  value.set("email", email);
  value.set("password", "Fictief-testwachtwoord-2026!");
  return value;
}

describe("e-mails voor accountregistratie en wachtwoordherstel", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.createClient.mockResolvedValue({ auth: { signUp: mocks.signUp, resetPasswordForEmail: mocks.resetPasswordForEmail } });
    mocks.signUp.mockResolvedValue({ error: null });
    mocks.resetPasswordForEmail.mockResolvedValue({ error: null });
    mocks.redirect.mockImplementation((path: string) => { throw new Error(`redirect:${path}`); });
  });

  it("vraagt een herstelmail aan met de vaste beveiligde terugkeerroute", async () => {
    const result = await requestPasswordReset({}, form(" dealer@example.test "));
    expect(mocks.resetPasswordForEmail).toHaveBeenCalledWith("dealer@example.test", { redirectTo: "https://www.example.test/auth/callback?next=/wachtwoord-wijzigen" });
    expect(result).toEqual({ message: "Als dit e-mailadres bekend is, ontvang je een beveiligde herstelmail." });
  });

  it("geeft voor een onbekend herstelaccount dezelfde reactie als voor een bekend account", async () => {
    const known = await requestPasswordReset({}, form());
    mocks.resetPasswordForEmail.mockResolvedValue({ error: { code: "user_not_found", status: 404 } });
    expect(await requestPasswordReset({}, form())).toEqual(known);
  });

  it.each(["recovery", "registration"] as const)("meldt een providerstoring bij %s zonder providergegevens", async kind => {
    const failure = { code: "unexpected_failure", message: "smtp_pass=private-value", status: 500 };
    (kind === "recovery" ? mocks.resetPasswordForEmail : mocks.signUp).mockResolvedValue({ error: failure });
    const result = await (kind === "recovery" ? requestPasswordReset : signUpDealer)({}, form());
    expect(result).toEqual({ error: kind === "recovery" ? "De herstelmail kon tijdelijk niet worden aangevraagd. Probeer het later opnieuw." : "Je registratie kon tijdelijk niet worden afgerond. Probeer het later opnieuw." });
    expect(JSON.stringify(result)).not.toContain("private-value");
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it.each(["recovery", "registration"] as const)("vangt een netwerkfout bij %s af zonder een verzonden mail te beloven", async kind => {
    (kind === "recovery" ? mocks.resetPasswordForEmail : mocks.signUp).mockRejectedValue(new Error("smtp secret"));
    const result = await (kind === "recovery" ? requestPasswordReset : signUpDealer)({}, form());
    expect(result.error).toBeDefined();
    expect(result).not.toHaveProperty("message");
    expect(JSON.stringify(result)).not.toContain("secret");
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it.each(["recovery", "registration"] as const)("maakt de e-maillimiet bij %s herstelbaar zichtbaar", async kind => {
    (kind === "recovery" ? mocks.resetPasswordForEmail : mocks.signUp).mockResolvedValue({ error: { code: "over_email_send_rate_limit", status: 429 } });
    const result = await (kind === "recovery" ? requestPasswordReset : signUpDealer)({}, form());
    expect(result).toEqual({ error: "Er zijn tijdelijk te veel e-mails aangevraagd. Wacht een paar minuten en probeer het opnieuw." });
  });

  it.each([requestPasswordReset, signUpDealer])("weigert ongeldige invoer voor het mailverzoek", async action => {
    const result = await action({}, form("ongeldig"));
    expect(result.error).toBeDefined();
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it("stuurt alleen na een geslaagde registratie naar de e-mailbevestiging", async () => {
    await expect(signUpDealer({}, form())).rejects.toThrow("redirect:/registreren/bevestig-email");
    expect(mocks.signUp).toHaveBeenCalledWith({ email: "dealer@example.test", password: "Fictief-testwachtwoord-2026!", options: { emailRedirectTo: "https://www.example.test/auth/callback?next=/dealer/registreren" } });
  });

  it("maakt een strengere wachtwoordeis begrijpelijk zichtbaar", async () => {
    mocks.signUp.mockResolvedValue({ error: { code: "weak_password" } });
    expect(await signUpDealer({}, form())).toEqual({ error: "Kies een sterker wachtwoord en probeer het opnieuw." });
  });
});
