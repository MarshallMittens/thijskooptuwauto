import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ requireUser: vi.fn(), createClient: vi.fn(), rpc: vi.fn(), redirect: vi.fn() }));
vi.mock("@/lib/auth/dal", () => ({ requireUser: mocks.requireUser }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));

import { registerCompany } from "./actions";

function registrationForm() {
  const input = new FormData();
  for (const [key, value] of Object.entries({
    legalName: "Fictief Autobedrijf B.V.", tradeName: "Fictief Auto", kvkNumber: "12345678",
    street: "Voorbeeldstraat", houseNumber: "12", postalCode: "1234AB", city: "Voorbeeldstad",
    contactName: "Fictieve Testpersoon", email: "test@example.test", phone: "0612345678",
  })) input.set(key, value);
  return input;
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.requireUser.mockResolvedValue({ companyId: null });
  mocks.createClient.mockResolvedValue({ rpc: mocks.rpc });
  mocks.rpc.mockResolvedValue({ data: "private-company-id", error: null });
  mocks.redirect.mockImplementation(() => { throw new Error("NEXT_REDIRECT"); });
});

describe("dealer registration completion", () => {
  it("returns a non-identifying receipt only after the authenticated database registration succeeds", async () => {
    const result = await registerCompany({}, registrationForm());
    expect(mocks.requireUser).toHaveBeenCalledWith("/dealer/registreren");
    expect(mocks.rpc).toHaveBeenCalledOnce();
    expect(mocks.rpc).toHaveBeenCalledWith("register_company", expect.objectContaining({ p_kvk_number: "12345678" }));
    expect(result).toEqual({ completedReceipt: expect.stringMatching(/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i) });
    expect(JSON.stringify(result)).not.toMatch(/private-company|Fictief|12345678|example\.test/);
    expect(mocks.redirect).not.toHaveBeenCalled();
  });

  it("never returns a completion receipt when saving fails", async () => {
    mocks.rpc.mockResolvedValue({ error: { message: "private database detail" } });
    const result = await registerCompany({ completedReceipt: "untrusted-old-success" }, registrationForm());
    expect(result.error).toContain("kon niet worden geregistreerd");
    expect(result.completedReceipt).toBeUndefined();
    expect(JSON.stringify(result)).not.toContain("private database detail");
  });

  it("does not claim completion for a response without a stored company identifier", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: null });
    const result = await registerCompany({}, registrationForm());
    expect(result.error).toBeTruthy();
    expect(result.completedReceipt).toBeUndefined();
  });

  it("validates input before attempting storage or producing a completion", async () => {
    const input = registrationForm();
    input.set("kvkNumber", "invalid");
    const result = await registerCompany({}, input);
    expect(result.error).toBeTruthy();
    expect(result.completedReceipt).toBeUndefined();
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it("preserves the existing-company redirect without reporting a new registration", async () => {
    mocks.requireUser.mockResolvedValue({ companyId: "existing-company" });
    await expect(registerCompany({}, registrationForm())).rejects.toThrow("NEXT_REDIRECT");
    expect(mocks.redirect).toHaveBeenCalledWith("/dealer");
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it("preserves authentication failure and never reaches the database", async () => {
    mocks.requireUser.mockRejectedValue(new Error("Unauthenticated"));
    await expect(registerCompany({}, registrationForm())).rejects.toThrow("Unauthenticated");
    expect(mocks.createClient).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});
