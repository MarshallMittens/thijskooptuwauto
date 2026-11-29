import "server-only";

import { z } from "zod";

let nextSendAt = 0;
const acceptedSchema = z.object({ id: z.string().uuid() });

/** Wait before loading private content, so the final authorization is not followed by a pacing delay. */
export async function waitForResendSlot() {
  const now = Date.now();
  const wait = Math.max(0, nextSendAt - now);
  nextSendAt = Math.max(now, nextSendAt) + 550;
  if (wait) await new Promise(resolve => setTimeout(resolve, wait));
}

/** Account-wide 429s remain retryable, including sends from another server process. */
export async function sendResendEmail(apiKey: string, idempotencyKey: string, body: Record<string, unknown>) {
  let response: Response;
  try {
    response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", "Idempotency-Key": idempotencyKey, "User-Agent": "Thijskooptuwauto/1.0" },
      body: JSON.stringify(body), signal: AbortSignal.timeout(8_000),
    });
  } catch (error) {
    throw new Error(error instanceof Error && ["TimeoutError", "AbortError"].includes(error.name) ? "resend_timeout" : "resend_unavailable");
  }
  if (!response.ok) throw new Error(`resend_status_${response.status}`);
  const accepted = acceptedSchema.safeParse(await response.json().catch(() => null));
  if (!accepted.success) throw new Error("resend_invalid_response");
  return accepted.data.id;
}
