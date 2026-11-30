import { describe, expect, it } from "vitest";
import { classifyPasswordUpdateError } from "./password-update-error";

describe("specific password recovery diagnostics", () => {
  it.each([
    ["length", "te kort"],
    ["characters", "tekencombinatie"],
    ["pwned", "datalek"],
  ])("recognizes weak-password reason %s", (reason, phrase) => {
    const result = classifyPasswordUpdateError({ name: "AuthWeakPasswordError", reasons: [reason], message: "PRIVATE" });
    expect(result).toMatchObject({ kind: "input", code: "weak_password", message: expect.stringContaining(phrase) });
    expect(result.message).not.toContain("PRIVATE");
  });
  it.each([
    ["session_expired", "herstelsessie is verlopen", "session"],
    ["session_not_found", "geen geldige inlogsessie", "session"],
    ["refresh_token_already_used", "ingetrokken", "session"],
    ["current_password_required", "huidige wachtwoord", "session"],
    ["over_email_send_rate_limit", "verificatiemails", "rate_limit"],
    ["over_request_rate_limit", "verbinding", "rate_limit"],
    ["email_address_not_authorized", "mailinstellingen", "unknown"],
    ["user_banned", "geblokkeerd", "unknown"],
    ["insufficient_aal", "extra authenticatiestap", "unknown"],
    ["conflict", "tegelijk", "unknown"],
    ["request_timeout", "reageerde niet op tijd", "unknown"],
    ["unexpected_failure", "interne fout", "unknown"],
  ])("maps %s without guessing at unrelated causes", (code, phrase, kind) => {
    expect(classifyPasswordUpdateError({ code })).toMatchObject({ code, kind, message: expect.stringContaining(phrase) });
  });
  it("distinguishes an expired recovery link from an expired verification code", () => {
    expect(classifyPasswordUpdateError({ code: "otp_expired" })).toMatchObject({ kind: "session" });
    expect(classifyPasswordUpdateError({ code: "otp_expired" }, { hasNonce: true })).toMatchObject({ kind: "reauthenticate" });
  });
  it("describes verification-code delivery uncertainty rather than a password update failure", () => {
    expect(classifyPasswordUpdateError({ code: "request_timeout" }, { operation: "send_code" }).message).toContain("inbox en spammap");
    expect(classifyPasswordUpdateError({ code: "unexpected_failure" }, { operation: "send_code" }).message).toContain("verificatiecode");
  });
  it("preserves known error codes over generic HTTP statuses", () => {
    expect(classifyPasswordUpdateError({ code: "user_banned", status: 401 })).toMatchObject({ kind: "unknown", code: "user_banned" });
    expect(classifyPasswordUpdateError({ code: "over_email_send_rate_limit", status: 429 })).toMatchObject({ code: "over_email_send_rate_limit" });
  });
  it("never exposes unknown codes, messages, reasons or bogus HTTP statuses", () => {
    expect(classifyPasswordUpdateError({ code: "PRIVATE", message: "PRIVATE", reasons: ["PRIVATE"], status: 999 })).toEqual({ kind: "unknown", code: "unknown", status: null, message: expect.not.stringContaining("PRIVATE") });
  });
});
