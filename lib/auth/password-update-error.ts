type FailureKind = "reauthenticate" | "session" | "input" | "rate_limit" | "unknown";
type PasswordUpdateFailure = { kind: FailureKind; message: string; code: string; status: number | null };
export type PasswordUpdateOperation = "update" | "send_code" | "sign_out";
type FailureContext = { operation?: PasswordUpdateOperation; hasNonce?: boolean };

function weakPasswordMessage(reasons: unknown) {
  // AuthWeakPasswordError exposes these documented reasons. Never parse or
  // display the provider's raw error message, which may contain private data.
  const values = Array.isArray(reasons) ? reasons : [];
  const messages = [
    ...(values.includes("length") ? ["Je wachtwoord is te kort volgens de accountbeveiliging. Kies een langer wachtwoord."] : []),
    ...(values.includes("characters") ? ["Je wachtwoord mist een vereiste tekencombinatie. Gebruik hoofdletters, kleine letters, cijfers en speciale tekens, zoals ! of #."] : []),
    ...(values.includes("pwned") ? ["Dit wachtwoord is bekend uit een datalek. Kies een volledig nieuw wachtwoord dat je nergens anders gebruikt."] : []),
  ];
  return messages.length ? messages.join(" ") : "Dit wachtwoord voldoet niet aan de beveiligingseisen. Kies een langer, uniek wachtwoord met verschillende soorten tekens.";
}

export function classifyPasswordUpdateError(error: unknown, context: FailureContext = {}): PasswordUpdateFailure {
  const detail = typeof error === "object" && error !== null ? error as { code?: unknown; status?: unknown; name?: unknown; reasons?: unknown } : {};
  const code = typeof detail.code === "string" ? detail.code : "";
  const status = typeof detail.status === "number" && Number.isInteger(detail.status) && detail.status >= 100 && detail.status <= 599 ? detail.status : null;
  const sending = context.operation === "send_code";
  const result = (kind: FailureKind, message: string, safeCode: string): PasswordUpdateFailure => ({ kind, message, code: safeCode, status });
  const session = (message: string, safeCode: string) => result("session", message + " Vraag een nieuwe herstellink aan en open de nieuwste e-mail in dezelfde browser.", safeCode);
  const technical = (message: string, safeCode: string) => result("unknown", message, safeCode);

  if (code === "same_password") return result("input", "Kies een nieuw wachtwoord dat anders is dan je huidige wachtwoord.", code);
  if (code === "weak_password" || detail.name === "AuthWeakPasswordError") return result("input", weakPasswordMessage(detail.reasons), "weak_password");
  if (code === "reauthentication_needed") return result("reauthenticate", "Je moet bevestigen dat jij dit account beheert. Vraag een verificatiecode aan en vul die in bij je nieuwe wachtwoord.", code);
  if (code === "reauthentication_not_valid") return result("reauthenticate", "De verificatiecode is onjuist of niet meer geldig. Controleer de code uit de nieuwste e-mail of vraag een nieuwe aan.", code);
  if (code === "otp_expired" && (context.hasNonce || sending)) return result("reauthenticate", "De verificatiecode is verlopen. Vraag een nieuwe code aan.", code);

  if (code === "session_expired") return session("Je herstelsessie is verlopen.", code);
  if (code === "session_not_found" || detail.name === "AuthSessionMissingError") return session("Er is geen geldige inlogsessie meer voor deze wachtwoordwijziging.", "session_not_found");
  if (code === "refresh_token_not_found" || code === "refresh_token_already_used") return session("Je browsersessie is niet meer geldig of is ingetrokken.", code);
  if (code === "flow_state_expired" || code === "flow_state_not_found" || code === "otp_expired") return session("De herstelprocedure is verlopen of al gebruikt.", code);
  if (code === "bad_jwt" || code === "no_authorization") return session("Je sessie kon niet worden geverifieerd.", code);
  if (code === "current_password_required") return session("De beveiligingsdienst vraagt om je huidige wachtwoord. Gebruik een nieuwe herstellink als je dat wachtwoord niet meer weet.", code);
  if (code === "invalid_credentials") return session("De beveiligingsdienst accepteert de gegevens van deze sessie niet.", code);

  if (code === "over_email_send_rate_limit") return result("rate_limit", "De limiet voor het versturen van verificatiemails is tijdelijk bereikt. Wacht even voordat je een nieuwe code aanvraagt. Een eerder ontvangen geldige code kun je nog gebruiken.", code);
  if (code === "over_request_rate_limit") return result("rate_limit", "Vanaf deze verbinding zijn tijdelijk te veel beveiligingsverzoeken gedaan. Probeer het over enkele minuten opnieuw.", code);
  if (code === "over_sms_send_rate_limit") return result("rate_limit", "De limiet voor sms-verificatie is tijdelijk bereikt. Wacht even voordat je opnieuw een code aanvraagt.", code);
  if (status === 429) return result("rate_limit", "De beveiligingsdienst heeft een tijdelijke verzoeklimiet bereikt. Probeer het over enkele minuten opnieuw.", "rate_limit");

  if (code === "email_address_not_authorized") return technical("De beveiligingsdienst mag geen verificatiemail naar dit adres versturen. Neem contact op met de beheerder om de mailinstellingen te laten controleren.", code);
  if (code === "email_not_confirmed") return technical("Je e-mailadres is nog niet bevestigd. Bevestig eerst je e-mailadres of neem contact op met de beheerder.", code);
  if (code === "email_provider_disabled" || code === "otp_disabled") return technical("De vereiste e-mailverificatie is niet beschikbaar. Neem contact op met de beheerder om de accountinstellingen te laten controleren.", code);
  if (code === "sms_send_failed") return technical("De beveiligingsdienst kon de verificatie-sms niet versturen. Probeer het later opnieuw of neem contact op met de beheerder.", code);
  if (code === "user_banned") return technical("Dit account is geblokkeerd. Neem contact op met de beheerder; opnieuw proberen heft de blokkade niet op.", code);
  if (code === "user_not_found") return technical("De beveiligingsdienst kan het account van deze sessie niet meer vinden. Neem contact op met de beheerder.", code);
  if (code === "user_sso_managed") return technical("Dit account wordt via een externe inlogdienst beheerd. Wijzig je wachtwoord via die dienst of vraag de beheerder om hulp.", code);
  if (code === "insufficient_aal") return technical("Voor deze handeling verlangt de beveiligingsdienst een extra authenticatiestap die niet beschikbaar is op deze pagina. Neem contact op met de beheerder.", code);
  if (code === "validation_failed") return technical(sending ? "De aanvraag voor een verificatiecode is door de beveiligingsdienst afgewezen. Vraag zo nodig een nieuwe herstellink aan." : "De beveiligingsdienst accepteert de opgegeven gegevens niet. Controleer je wachtwoord en eventuele verificatiecode.", code);
  if (code === "conflict") return technical("Er worden mogelijk meerdere accountwijzigingen tegelijk verwerkt. Sluit andere tabbladen met deze herstelpagina en probeer het opnieuw.", code);
  if (code === "request_timeout" || detail.name === "AuthRetryableFetchError" || status === 408 || status === 504) return technical(sending ? "De aanvraag voor een verificatiecode duurde te lang. Controleer eerst je inbox en spammap voordat je opnieuw een code aanvraagt." : "De beveiligingsdienst reageerde niet op tijd. Het is niet bevestigd of je wachtwoord is gewijzigd. Probeer eerst in te loggen met je nieuwe wachtwoord.", code === "request_timeout" ? code : "connection_timeout");
  if (code === "hook_timeout" || code === "hook_timeout_after_retry") return technical("Een aanvullende beveiligingscontrole reageert niet op tijd. Probeer het later opnieuw; blijft dit gebeuren, neem dan contact op met de beheerder.", code);
  if (code === "unexpected_failure" || (status !== null && status >= 500)) return technical(sending ? "Door een technische storing kon de aanvraag voor een verificatiecode niet worden bevestigd. Probeer het later opnieuw." : "De accountbeveiliging geeft een interne fout. De wachtwoordwijziging is niet bevestigd. Probeer het later opnieuw of geef de foutreferentie aan de beheerder.", code === "unexpected_failure" ? code : "service_error");
  if (status === 401) return session("Je sessie kon niet worden geverifieerd.", "invalid_session");
  if (status === 403) return technical("De beveiligingsdienst weigert deze handeling. Neem contact op met de beheerder als een nieuwe herstellink niet helpt.", "forbidden");

  return technical(sending ? "De aanvraag voor een verificatiecode kon niet worden bevestigd. Controleer je inbox en probeer het zo nodig later opnieuw." : "Het wachtwoord kon niet worden gewijzigd. Geef de foutreferentie door aan de beheerder als het opnieuw gebeurt.", "unknown");
}
