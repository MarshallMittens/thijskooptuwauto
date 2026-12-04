type AuthEmailError = { code?: unknown; status?: unknown };

function details(error: unknown): AuthEmailError {
  return error && typeof error === "object" ? error : {};
}

export function isUnknownRecoveryAccount(error: unknown) {
  return details(error).code === "user_not_found";
}

export function authEmailFailureMessage(error: unknown, kind: "registration" | "recovery" | "confirmation") {
  const { code, status } = details(error);
  if (status === 429 || code === "over_email_send_rate_limit" || code === "over_request_rate_limit") {
    return "Er zijn tijdelijk te veel e-mails aangevraagd. Wacht een paar minuten en probeer het opnieuw.";
  }
  if (kind === "registration" && code === "weak_password") {
    return "Kies een sterker wachtwoord en probeer het opnieuw.";
  }
  if (kind === "confirmation") return "De verificatiemail kon tijdelijk niet worden aangevraagd. Probeer het later opnieuw of neem contact met ons op.";
  return kind === "registration"
    ? "Je registratie kon tijdelijk niet worden afgerond. Probeer het later opnieuw."
    : "De herstelmail kon tijdelijk niet worden aangevraagd. Probeer het later opnieuw.";
}
