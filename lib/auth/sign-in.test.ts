import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(), signInWithPassword: vi.fn(), getAccessContext: vi.fn(), redirect: vi.fn(),
}));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("@/lib/auth/dal", () => ({ getAccessContext: mocks.getAccessContext, requireUser: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));
import { signIn } from "@/app/auth/actions";

function credentials(returnTo?: string) {
  const form = new FormData();
  form.set("email", "beheerder@example.test");
  form.set("password", "Fictief-testwachtwoord-2026!");
  if (returnTo) form.set("returnTo", returnTo);
  return form;
}

describe("doorverwijzing van de inlogactie", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.createClient.mockResolvedValue({ auth: { signInWithPassword: mocks.signInWithPassword } });
    mocks.signInWithPassword.mockResolvedValue({ error: null });
    mocks.getAccessContext.mockResolvedValue({ isStaff: true });
    mocks.redirect.mockImplementation((path: string) => { throw new Error(`redirect:${path}`); });
  });

  it.each([undefined, "/beheer", "/dealer"])("stuurt een succesvol ingelogde beheerder naar aanvragen bij terugkeerpad %s", async (returnTo) => {
    await expect(signIn({}, credentials(returnTo))).rejects.toThrow("redirect:/beheer/aanvragen");
    expect(mocks.signInWithPassword).toHaveBeenCalledOnce();
    expect(mocks.getAccessContext).toHaveBeenCalledOnce();
  });

  it("behoudt het dealerportaal als standaardbestemming voor een dealer", async () => {
    mocks.getAccessContext.mockResolvedValue({ isStaff: false });
    await expect(signIn({}, credentials())).rejects.toThrow("redirect:/dealer");
  });

  it("laat Supabase bestaande kortere wachtwoorden verifiëren zonder de registratie-eisen te versoepelen", async () => {
    const form = credentials();
    form.set("password", "oudtest8");
    mocks.getAccessContext.mockResolvedValue({ isStaff: false });
    await expect(signIn({}, form)).rejects.toThrow("redirect:/dealer");
    expect(mocks.signInWithPassword).toHaveBeenCalledWith({ email: "beheerder@example.test", password: "oudtest8" });
  });

  it("wijst na geweigerde inloggegevens geen bestemming of rol toe", async () => {
    mocks.signInWithPassword.mockResolvedValue({ error: { message: "invalid_credentials" } });
    expect(await signIn({}, credentials("/beheer"))).toEqual({ error: "Inloggen is niet gelukt. Controleer je gegevens." });
    expect(mocks.getAccessContext).not.toHaveBeenCalled();
    expect(mocks.redirect).not.toHaveBeenCalled();
  });
});
