import { randomBytes } from "node:crypto";
import { IDEMPOTENCY_KEY, RESUMED_KEY, STORAGE_KEY } from "@/lib/applications/session";

// This isolated landing page runs before any analytics. GET never consumes a code.
export async function GET() {
  const nonce = randomBytes(18).toString("base64");
  return new Response(`<!doctype html>
<html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Verder met je auto | Thijskooptuwauto</title>
<style nonce="${nonce}">body{margin:0;background:#f8f6f2;color:#111;font:1.1rem/1.6 system-ui}main{margin:12vh auto;padding:1.5rem;max-width:28rem}h1{line-height:1.1}a{color:#934400;font-weight:bold}</style></head>
<body><main><strong>Thijskooptuwauto</strong><h1>Verder met je auto</h1>
<p role="status" id="status">Je ingevulde gegevens worden opgehaald…</p>
<a hidden id="restart" href="/auto-aanmelden">Nieuwe aanmelding starten</a>
<noscript>Schakel JavaScript in en scan de code opnieuw.</noscript></main>
<script nonce="${nonce}">
(async () => {
  const token = location.hash.slice(1);
  history.replaceState(null, "", location.pathname);
  const message = document.getElementById("status");
  function fail(text) {
    message.textContent = text;
    document.getElementById("restart").hidden = false;
  }
  const expired = "Deze QR-code is verlopen of al gebruikt. Vraag bij de foto’s op je computer een nieuwe code aan.";
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return fail(expired);
  try {
    sessionStorage.setItem("qr-storage-check", "1");
    sessionStorage.removeItem("qr-storage-check");
  } catch {
    return fail("Open deze link in een browser die tijdelijke opslag toestaat en scan opnieuw.");
  }
  try {
    const response = await fetch("/api/applications/handoff", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "claim", token })
    });
    if (!response.ok) throw Error();
    const result = await response.json();
    if (result.state !== "received") return fail(expired);
    sessionStorage.setItem("${STORAGE_KEY}", JSON.stringify({ ...result.payload, step: 4 }));
    sessionStorage.setItem("${IDEMPOTENCY_KEY}", result.attempt);
    sessionStorage.setItem("${RESUMED_KEY}", result.attempt);
    location.replace("/auto-aanmelden");
  } catch {
    fail("Het ophalen is niet gelukt. Controleer je verbinding en scan opnieuw of ga verder op je computer.");
  }
})();
</script></body></html>`, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
      "X-Robots-Tag": "noindex, nofollow",
      "Content-Security-Policy": `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'`,
    },
  });
}
