type FailureKind = "reauthenticate" | "session" | "input" | "rate_limit" | "unknown";
type PasswordUpdateFailure = { kind: FailureKind; message: string; code: string; status: number | null };
const sessionCodes = new Set(["bad_jwt", "no_authorization", "session_not_found", "session_expired", "refresh_token_not_found", "refresh_token_already_used", "flow_state_expired", "flow_state_not_found", "otp_expired"]);
const diagnosticCodes = new Set(["unexpected_failure", "request_timeout", "validation_failed", "conflict", "user_banned", "user_not_found", "user_sso_managed", "insufficient_aal", "invalid_credentials", "current_password_required", "hook_timeout", "hook_timeout_after_retry"]);

export function classifyPasswordUpdateError(error: unknown): PasswordUpdateFailure {
  const detail = typeof error === "object" && error !== null ? error as { code?: unknown; status?: unknown; name?: unknown } : {};
  const code = typeof detail.code === "string" ? detail.code : "";
  const status = typeof detail.status === "number" && Number.isInteger(detail.status) && detail.status >= 100 && detail.status <= 599 ? detail.status : null;
  const result = (kind: FailureKind, message: string, safeCode = code): PasswordUpdateFailure => ({ kind, message, code: safeCode, status });
  if (code === "same_password") return result("input", "Kies een nieuw wachtwoord dat anders is dan je huidige wachtwoord.");
  if (code === "weak_password") return result("input", "Dit wachtwoord voldoet niet aan de beveiligingseisen. Kies een uniek, sterker wachtwoord met minimaal 12 tekens, hoofdletters, kleine letters, cijfers en speciale tekens.");
  if (code === "reauthentication_needed") return result("reauthenticate", "Extra verificatie is nodig. Vraag hieronder een verificatiecode aan en vul die in.");
  if (code === "reauthentication_not_valid") return result("reauthenticate", "De verificatiecode is onjuist of verlopen. Controleer de code of vraag een nieuwe aan.");
  if (sessionCodes.has(code) || detail.name === "AuthSessionMissingError" || status === 401) return result("session", "Je herstelsessie is verlopen of niet meer geldig. Vraag een nieuwe herstellink aan.", sessionCodes.has(code) ? code : "invalid_session");
  if (code === "current_password_required" || code === "invalid_credentials") return result("session", "Voor deze sessie kan het wachtwoord niet worden gewijzigd. Vraag een nieuwe herstellink aan en gebruik de nieuwste e-mail.");
  if (status === 429 || ["over_email_send_rate_limit", "over_request_rate_limit", "over_sms_send_rate_limit"].includes(code)) return result("rate_limit", "Er zijn tijdelijk te veel verzoeken gedaan. Wacht even en probeer het opnieuw.", "rate_limit");
  return result("unknown", "Het wachtwoord kon niet worden gewijzigd. Probeer het opnieuw of geef de foutreferentie door aan de beheerder.", diagnosticCodes.has(code) ? code : "unknown");
}
