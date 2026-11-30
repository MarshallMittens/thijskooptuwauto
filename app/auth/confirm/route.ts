import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { z } from "zod";

import { resolveEmailConfirmationDestination } from "@/lib/auth/email-confirmation";
import { getAppUrl } from "@/lib/config/app-url";
import { createClient } from "@/lib/supabase/server";

const confirmationSchema = z.object({
  // Supabase GenerateTokenHash uses SHA-224; PKCE mails can include its flow prefix.
  token_hash: z.string().regex(/^(?:pkce_)?[a-f0-9]{56}$/),
  type: z.enum(["email", "recovery"]),
  redirect_to: z.string().max(4096).nullable(),
});

const noncePattern = /^[a-f0-9]{64}$/;
function confirmationCookieName(appUrl: string) {
  return new URL(appUrl).protocol === "https:" ? "__Host-thijs-auth-confirm" : "thijs-auth-confirm";
}

function readConfirmationNonce(request: Request, appUrl: string) {
  const name = confirmationCookieName(appUrl);
  const values = (request.headers.get("cookie") ?? "").split(";").map(value => value.trim()).filter(value => value.startsWith(`${name}=`));
  if (values.length !== 1) return null;
  const nonce = values[0].slice(name.length + 1);
  return noncePattern.test(nonce) ? nonce : null;
}

function formChallenge(nonce: string, input: z.infer<typeof confirmationSchema>) {
  return createHmac("sha256", nonce).update(JSON.stringify([input.token_hash, input.type, input.redirect_to])).digest("hex");
}

function hasValidChallenge(request: Request, appUrl: string, input: z.infer<typeof confirmationSchema>, value: FormDataEntryValue | null) {
  const nonce = readConfirmationNonce(request, appUrl);
  if (!nonce || typeof value !== "string" || !noncePattern.test(value)) return false;
  return timingSafeEqual(Buffer.from(value, "hex"), Buffer.from(formChallenge(nonce, input), "hex"));
}

function headers(appUrl: string) {
  return {
    "Cache-Control": "private, no-store, max-age=0",
    "Referrer-Policy": "no-referrer",
    "X-Robots-Tag": "noindex, nofollow, noarchive",
    "Content-Security-Policy": `default-src 'none'; style-src 'unsafe-inline'; form-action ${appUrl}; base-uri 'none'; frame-ancestors 'none'`,
  };
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character] ?? character);
}

function htmlResponse(appUrl: string, title: string, content: string, status = 200) {
  return new NextResponse(`<!doctype html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)} | Thijs koopt uw auto</title></head><body style="margin:0;background:#f7f4ef;color:#111827;font-family:Arial,Helvetica,sans-serif"><main style="max-width:520px;margin:48px auto;padding:0 16px"><section style="overflow:hidden;border:1px solid #e2e8f0;border-radius:18px;background:white"><header style="padding:24px;background:#111;color:white;font-size:22px;font-weight:bold;border-bottom:4px solid #f7941e">THIJS KOOPT UW AUTO</header><div style="padding:28px"><h1 style="margin:0 0 20px;font-size:28px;line-height:1.2">${escapeHtml(title)}</h1>${content}</div></section></main></body></html>`, {
    status,
    headers: { ...headers(appUrl), "Content-Type": "text/html; charset=utf-8" },
  });
}

function invalidLink(appUrl: string, status = 400, temporary = false) {
  return htmlResponse(appUrl, temporary ? "Probeer het later opnieuw" : "Vraag een nieuwe link aan", `<p style="line-height:1.7">${temporary ? "De beveiligde link kon tijdelijk niet worden verwerkt. Probeer het later opnieuw." : "Deze link is ongeldig, verlopen of al gebruikt. Vraag een nieuwe link aan om verder te gaan."}</p><p style="line-height:1.8"><a href="${escapeHtml(appUrl)}/wachtwoord-vergeten" style="color:#a64b00">Nieuwe herstellink aanvragen</a><br><a href="${escapeHtml(appUrl)}/mijn-aanvraag" style="color:#a64b00">Mijn autoaanvraag openen</a><br><a href="${escapeHtml(appUrl)}/inloggen" style="color:#a64b00">Naar inloggen</a></p>`, status);
}

function browserConfirmationRequired(appUrl: string) {
  return htmlResponse(appUrl, "Open de link opnieuw", `<p style="line-height:1.7">De bevestiging kon niet veilig worden gekoppeld aan deze browser. Open de oorspronkelijke link uit je e-mail opnieuw, in dezelfde browser met cookies ingeschakeld, en klik nogmaals op de knop. Er is bij deze controle geen herstellink gebruikt.</p><p><a href="${escapeHtml(appUrl)}/wachtwoord-vergeten" style="color:#a64b00">Nieuwe herstellink aanvragen</a></p>`, 403);
}

export async function GET(request: Request) {
  const appUrl = getAppUrl();
  const url = new URL(request.url);
  const parsed = confirmationSchema.safeParse({ token_hash: url.searchParams.get("token_hash"), type: url.searchParams.get("type"), redirect_to: url.searchParams.get("redirect_to") });
  if (url.origin !== appUrl || !parsed.success) return invalidLink(appUrl);
  const destination = resolveEmailConfirmationDestination(parsed.data.type, parsed.data.redirect_to, appUrl);
  if (!destination) return invalidLink(appUrl);
  const label = parsed.data.type === "recovery" ? "Nieuw wachtwoord kiezen" : destination.startsWith("/mijn-aanvraag/") ? "Mijn aanvraag openen" : "E-mailadres bevestigen";
  const nonce = readConfirmationNonce(request, appUrl) ?? randomBytes(32).toString("hex");
  const inputs = Object.entries({ ...parsed.data, challenge: formChallenge(nonce, parsed.data) }).filter(([, value]) => value !== null).map(([name, value]) => `<input type="hidden" name="${name}" value="${escapeHtml(value ?? "")}">`).join("");
  // Opening or scanning an email link must not consume its one-time token.
  const response = htmlResponse(appUrl, label, `<p style="line-height:1.7">Klik hieronder om veilig verder te gaan. Deze link is persoonlijk en eenmalig te gebruiken.</p><form method="post" action="${escapeHtml(appUrl)}/auth/confirm">${inputs}<button type="submit" style="margin-top:12px;padding:14px 20px;border:0;border-radius:10px;background:#f7941e;color:#111;font:700 16px Arial,sans-serif;cursor:pointer">${label}</button></form>`);
  response.cookies.set(confirmationCookieName(appUrl), nonce, { httpOnly: true, secure: new URL(appUrl).protocol === "https:", sameSite: "strict", path: "/", maxAge: 900 });
  return response;
}

export async function POST(request: Request) {
  const appUrl = getAppUrl();
  const origin = request.headers.get("origin");
  const fetchSite = request.headers.get("sec-fetch-site");
  // A real HTML form with Referrer-Policy: no-referrer sends Origin: null.
  // Never rely on a missing/null Origin alone: require the browser-bound challenge.
  if (new URL(request.url).origin !== appUrl || (origin !== null && origin !== "null" && origin !== appUrl)
    || (fetchSite !== null && fetchSite !== "same-origin" && fetchSite !== "none")) return invalidLink(appUrl, 403);
  const form = await request.formData().catch(() => null);
  const parsed = confirmationSchema.safeParse({ token_hash: form?.get("token_hash"), type: form?.get("type"), redirect_to: form?.get("redirect_to") ?? null });
  if (!parsed.success) return invalidLink(appUrl);
  const destination = resolveEmailConfirmationDestination(parsed.data.type, parsed.data.redirect_to, appUrl);
  if (!destination) return invalidLink(appUrl);
  if (!hasValidChallenge(request, appUrl, parsed.data, form?.get("challenge") ?? null)) return browserConfirmationRequired(appUrl);
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.verifyOtp({ token_hash: parsed.data.token_hash, type: parsed.data.type });
    if (error || !data.session) return invalidLink(appUrl);
    const target = new URL(destination, appUrl);
    if (target.pathname === "/mijn-aanvraag/activeren") {
      const { error: claimError } = await supabase.rpc("claim_seller_application", { p_reference: target.searchParams.get("referentie")! });
      return NextResponse.redirect(new URL(claimError ? "/mijn-aanvraag?fout=koppelen" : "/mijn-aanvraag?geverifieerd=1", appUrl), { status: 303, headers: headers(appUrl) });
    }
    return NextResponse.redirect(target, { status: 303, headers: headers(appUrl) });
  } catch {
    return invalidLink(appUrl, 503, true);
  }
}
