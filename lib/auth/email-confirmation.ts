import { getSafeInternalPath } from "./safe-redirect";

export type EmailConfirmationType = "email" | "recovery";

export function resolveEmailConfirmationDestination(
  type: EmailConfirmationType,
  redirectTo: string | null,
  appUrl: string,
) {
  const fallback = type === "recovery" ? "/wachtwoord-wijzigen" : "/dealer/registreren";
  if (!redirectTo) return fallback;
  try {
    const callback = new URL(redirectTo);
    if (callback.origin !== new URL(appUrl).origin || callback.username || callback.password || callback.hash
      || !["/", "/auth/callback", "/auth/confirm"].includes(callback.pathname)) return null;
    const next = getSafeInternalPath(callback.searchParams.get("next") ?? fallback, "");
    if (type === "recovery") return next === "/wachtwoord-wijzigen" ? next : null;
    return next === "/dealer/registreren" ? next : null;
  } catch {
    return null;
  }
}
