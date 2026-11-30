import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ createClient: vi.fn(), requireUser: vi.fn(), updateUser: vi.fn(), reauthenticate: vi.fn(), signOut: vi.fn(), redirect: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("@/lib/auth/dal", () => ({ getAccessContext: vi.fn(), requireUser: mocks.requireUser }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));
import { updatePassword } from "@/app/auth/actions";

function form(password = "Uniek-fictief-test-2026!", confirmation = password, nonce?: string) {
  const value = new FormData();
  value.set("password", password);
  value.set("confirmation", confirmation);
  if (nonce !== undefined) value.set("nonce", nonce);
  return value;
}

describe("wachtwoord wijzigen", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.requireUser.mockResolvedValue({ userId: "test" });
    mocks.createClient.mockResolvedValue({ auth: { updateUser: mocks.updateUser, reauthenticate: mocks.reauthenticate, signOut: mocks.signOut } });
    mocks.updateUser.mockResolvedValue({ error: null });
    mocks.reauthenticate.mockResolvedValue({ error: null });
    mocks.signOut.mockResolvedValue({ error: null });
    mocks.redirect.mockImplementation((path: string) => { throw new Error(`redirect:${path}`); });
  });
  it("requires a verified session before updating or sending a code", async () => {
    mocks.requireUser.mockRejectedValue(new Error("not_authenticated"));
    const request = new FormData(); request.set("intent", "send-code");
    await expect(updatePassword({}, form())).rejects.toThrow("not_authenticated");
    await expect(updatePassword({}, request)).rejects.toThrow("not_authenticated");
    expect(mocks.createClient).not.toHaveBeenCalled();
  });
  it("rejects short and nonmatching passwords before Auth", async () => {
    expect((await updatePassword({}, form("short"))).error).toMatch(/12 tekens/);
    expect((await updatePassword({}, form(undefined, "another"))).error).toMatch(/niet gelijk/);
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });
  it("changes a password through the signed-in user and signs out globally", async () => {
    await expect(updatePassword({}, form())).rejects.toThrow("redirect:/inloggen?wachtwoord=gewijzigd");
    expect(mocks.updateUser).toHaveBeenCalledWith({ password: "Uniek-fictief-test-2026!" });
    expect(mocks.signOut).toHaveBeenCalledWith({ scope: "global" });
    expect(mocks.reauthenticate).not.toHaveBeenCalled();
  });
  it.each([["same_password", "anders is"], ["weak_password", "beveiligingseisen"]])("explains %s without signing out", async (code, message) => {
    mocks.updateUser.mockResolvedValue({ error: { code, status: 422, message: "private details" } });
    const result = await updatePassword({}, form());
    expect(result.error).toContain(message);
    expect(JSON.stringify(result)).not.toContain("private details");
    expect(mocks.signOut).not.toHaveBeenCalled();
    expect(mocks.redirect).not.toHaveBeenCalled();
  });
  it("does not falsely report a failed password change if global logout fails", async () => {
    const logger = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    try {
      mocks.signOut.mockResolvedValue({ error: { code: "unexpected_failure", status: 500 } });
      expect(await updatePassword({}, form())).toMatchObject({ passwordChanged: true, message: "Je wachtwoord is gewijzigd." });
      expect(mocks.updateUser).toHaveBeenCalledOnce();
      expect(mocks.redirect).not.toHaveBeenCalled();
    } finally { logger.mockRestore(); }
  });
  it("offers a new recovery link for a missing session", async () => {
    mocks.updateUser.mockResolvedValue({ error: { code: "session_not_found", status: 403 } });
    expect(await updatePassword({}, form())).toMatchObject({ needsNewLink: true });
    expect(mocks.signOut).not.toHaveBeenCalled();
  });
  it("requests a code only by explicit action and passes the code to Auth", async () => {
    mocks.updateUser.mockResolvedValueOnce({ error: { code: "reauthentication_needed" } });
    const needsCode = await updatePassword({}, form());
    expect(needsCode.needsCode).toBe(true);
    expect(mocks.reauthenticate).not.toHaveBeenCalled();
    const request = new FormData(); request.set("intent", "send-code");
    const sent = await updatePassword(needsCode, request);
    expect(sent).toMatchObject({ needsCode: true, message: expect.stringContaining("aangevraagd") });
    expect(mocks.reauthenticate).toHaveBeenCalledOnce();
    expect(mocks.updateUser).toHaveBeenCalledOnce();
    expect((await updatePassword(sent, form())).needsCode).toBe(true);
    expect(mocks.updateUser).toHaveBeenCalledOnce();
    await expect(updatePassword(sent, form(undefined, undefined, "123456"))).rejects.toThrow("redirect:/inloggen?wachtwoord=gewijzigd");
    expect(mocks.updateUser).toHaveBeenLastCalledWith({ password: "Uniek-fictief-test-2026!", nonce: "123456" });
  });
  it("preserves reauthentication after an incorrect code or rate limit", async () => {
    mocks.updateUser.mockResolvedValue({ error: { code: "reauthentication_not_valid" } });
    expect(await updatePassword({ needsCode: true }, form(undefined, undefined, "123456"))).toMatchObject({ needsCode: true, error: expect.stringContaining("onjuist") });
    mocks.reauthenticate.mockResolvedValue({ error: { code: "over_email_send_rate_limit", status: 429 } });
    const request = new FormData(); request.set("intent", "send-code");
    const result = await updatePassword({ needsCode: true }, request);
    expect(result).toMatchObject({ needsCode: true, error: expect.stringContaining("limiet"), errorCode: "over_email_send_rate_limit", errorReference: expect.stringMatching(/^[a-f0-9]{8}$/) });
    expect(result.message).toBeUndefined();
  });
  it("logs only a safe diagnostic reference for unexpected provider errors", async () => {
    const logger = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    try {
      mocks.updateUser.mockResolvedValue({ error: { code: "unexpected_failure", status: 500, message: "private-token" } });
      const result = await updatePassword({}, form());
      expect(result.errorReference).toMatch(/^[a-f0-9]{8}$/);
      expect(result.errorCode).toBe("unexpected_failure");
      expect(logger).toHaveBeenCalledWith("auth.password_update_failed", { code: "unexpected_failure", status: 500, operation: "update", reference: result.errorReference });
      expect(JSON.stringify(logger.mock.calls)).not.toContain("private-token");
      expect(JSON.stringify(logger.mock.calls)).not.toContain("Uniek-fictief-test-2026!");
      expect(mocks.redirect).not.toHaveBeenCalled();
    } finally { logger.mockRestore(); }
  });
  it("passes only documented weak-password reasons into a specific Dutch message", async () => {
    mocks.updateUser.mockResolvedValue({ error: { code: "weak_password", reasons: ["length", "characters", "pwned", "private-reason"], message: "private-message" } });
    const result = await updatePassword({}, form());
    expect(result.error).toContain("te kort");
    expect(result.error).toContain("tekencombinatie");
    expect(result.error).toContain("datalek");
    expect(result.errorCode).toBe("weak_password");
    expect(JSON.stringify(result)).not.toContain("private-");
  });
  it("allows a new verification code rather than restarting recovery for an expired submitted OTP", async () => {
    mocks.updateUser.mockResolvedValue({ error: { code: "otp_expired", status: 403 } });
    expect(await updatePassword({ needsCode: true }, form(undefined, undefined, "123456"))).toMatchObject({ needsCode: true, errorCode: "otp_expired", error: expect.stringContaining("verlopen") });
  });
});
