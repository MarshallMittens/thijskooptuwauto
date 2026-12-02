import { NextResponse } from "next/server";

import { getSafeInternalPath } from "@/lib/auth/safe-redirect";
import { getAppUrl } from "@/lib/config/app-url";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const requestedNext = url.searchParams.get("next") ?? "/dealer";
  const next = getSafeInternalPath(requestedNext, "/dealer");
  const appUrl = getAppUrl();

  const targetPath = new URL(next, appUrl).pathname;
  if (targetPath === "/mijn-aanvraag" || targetPath.startsWith("/mijn-aanvraag/")) {
    return NextResponse.redirect(new URL("/contact", appUrl));
  }

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      const target = new URL(next, appUrl);
      return NextResponse.redirect(target);
    }
  }

  return NextResponse.redirect(new URL("/inloggen?error=callback", appUrl));
}
