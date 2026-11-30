"use server";

import { randomUUID } from "node:crypto";
import { redirect } from "next/navigation";

import { getAccessContext, requireUser } from "@/lib/auth/dal";
import { getSignInRedirectPath } from "@/lib/auth/safe-redirect";
import {
  credentialsSchema,
  passwordUpdateSchema,
  recoveryEmailSchema,
  signInCredentialsSchema,
} from "@/lib/auth/validation";
import { getAppUrl } from "@/lib/config/app-url";
import { authEmailFailureMessage, isUnknownRecoveryAccount } from "@/lib/email/auth-email-error";
import { createClient } from "@/lib/supabase/server";
import { classifyPasswordUpdateError, type PasswordUpdateOperation } from "@/lib/auth/password-update-error";

export type AuthActionState = { error?: string };
export type PasswordRecoveryState = { error?: string; message?: string; needsCode?: boolean; needsNewLink?: boolean; passwordChanged?: boolean; errorCode?: string; errorReference?: string };

export async function signIn(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = signInCredentialsSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Controleer de invoer." };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: "Inloggen is niet gelukt. Controleer je gegevens." };

  const returnTo = formData.get("returnTo");
  const context = await getAccessContext();
  redirect(getSignInRedirectPath(returnTo, context));
}

export async function signUpDealer(
  _previousState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = credentialsSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Controleer de invoer." };
  }

  try {
    const supabase = await createClient();
    const appUrl = getAppUrl();
    const { error } = await supabase.auth.signUp({
      ...parsed.data,
      options: { emailRedirectTo: `${appUrl}/auth/callback?next=/dealer/registreren` },
    });
    if (error) return { error: authEmailFailureMessage(error, "registration") };
  } catch (error) {
    return { error: authEmailFailureMessage(error, "registration") };
  }
  redirect("/registreren/bevestig-email");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

export async function requestPasswordReset(
  _previousState: PasswordRecoveryState,
  formData: FormData,
): Promise<PasswordRecoveryState> {
  const parsed = recoveryEmailSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Controleer het e-mailadres." };
  }

  try {
    const supabase = await createClient();
    const appUrl = getAppUrl();
    const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
      redirectTo: `${appUrl}/auth/callback?next=/wachtwoord-wijzigen`,
    });
    if (error && !isUnknownRecoveryAccount(error)) {
      return { error: authEmailFailureMessage(error, "recovery") };
    }
  } catch (error) {
    return { error: authEmailFailureMessage(error, "recovery") };
  }

  return {
    message: "Als dit e-mailadres bekend is, ontvang je een beveiligde herstelmail.",
  };
}

function passwordUpdateFailure(error: unknown, needsCode = false, operation: PasswordUpdateOperation = "update", hasNonce = false): PasswordRecoveryState {
  const failure = classifyPasswordUpdateError(error, { operation, hasNonce });
  const base = { error: failure.message, errorCode: failure.code };
  if (failure.kind === "reauthenticate") return { ...base, needsCode: true };
  if (failure.kind === "session") return { ...base, needsNewLink: true };
  if (failure.kind !== "unknown" && failure.kind !== "rate_limit") return { ...base, needsCode };
  const reference = randomUUID().slice(0, 8);
  // Never log a provider message, password, code from email, token or account identifier.
  console.warn("auth.password_update_failed", { reference, operation, code: failure.code, status: failure.status });
  return { ...base, errorReference: reference, needsCode };
}

export async function updatePassword(
  previousState: PasswordRecoveryState,
  formData: FormData,
): Promise<PasswordRecoveryState> {
  await requireUser("/wachtwoord-wijzigen");
  const needsCode = previousState.needsCode === true;
  if (formData.get("intent") === "send-code") {
    // A code is sent only following an explicit user action. The existing
    // Supabase session, recipient binding and Auth rate limits are authoritative.
    try {
      const supabase = await createClient();
      const { error } = await supabase.auth.reauthenticate();
      if (error) return passwordUpdateFailure(error, true, "send_code");
      return { needsCode: true, message: "De verificatiecode is aangevraagd. Controleer je inbox en spammap. Vul de nieuwste code en je nieuwe wachtwoord in." };
    } catch (error) {
      return passwordUpdateFailure(error, true, "send_code");
    }
  }

  const parsed = passwordUpdateSchema.safeParse({
    password: formData.get("password"),
    confirmation: formData.get("confirmation"),
  });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Controleer de wachtwoorden.", needsCode };
  }

  const submittedNonce = formData.get("nonce");
  const nonce = typeof submittedNonce === "string" ? submittedNonce.trim() : "";
  if ((needsCode || submittedNonce !== null) && !/^[0-9]{6,10}$/.test(nonce)) {
    return { error: "Vul de verificatiecode uit je e-mail in.", needsCode: true };
  }

  let supabase: Awaited<ReturnType<typeof createClient>>;
  try {
    supabase = await createClient();
    const { error } = await supabase.auth.updateUser({
      password: parsed.data.password,
      ...(nonce ? { nonce } : {}),
    });
    if (error) return passwordUpdateFailure(error, needsCode, "update", Boolean(nonce));
  } catch (error) {
    return passwordUpdateFailure(error, needsCode, "update", Boolean(nonce));
  }

  // A failure to revoke sessions must not be reported as a failed password save.
  let signedOut = false;
  try {
    const { error } = await supabase.auth.signOut({ scope: "global" });
    signedOut = !error;
    if (error) {
      const failure = classifyPasswordUpdateError(error, { operation: "sign_out" });
      console.warn("auth.password_signout_failed", { code: failure.code, status: failure.status });
    }
  } catch {
    // Network errors during sign-out must not leak provider details.
    console.warn("auth.password_signout_failed");
  }
  if (signedOut) redirect("/inloggen?wachtwoord=gewijzigd");
  return { passwordChanged: true, message: "Je wachtwoord is gewijzigd.", error: "Het afmelden van alle apparaten kon niet worden bevestigd. Log opnieuw uit en daarna in met je nieuwe wachtwoord." };
}
