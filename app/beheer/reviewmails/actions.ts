"use server";

import { randomUUID } from "node:crypto";
import { z } from "zod";

import { requireAdminRole } from "@/lib/auth/dal";
import { getAppUrl } from "@/lib/config/app-url";
import { getEmailSender } from "@/lib/email/sender";
import { getGoogleReviewUrl } from "@/lib/email/sale-review";
import { buildSaleReviewEmail } from "@/lib/email/sale-review-template";
import { sendResendEmail, waitForResendSlot } from "@/lib/email/resend";

const schema = z.object({ recipient: z.string().trim().email().max(254) });

/** Explicit, authenticated test only: never schedules or marks a real sale. */
export async function sendSaleReviewTestAction(input: unknown) {
  await requireAdminRole();
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Vul een geldig e-mailadres voor de proefmail in." };
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return { ok: false, message: "Resend is niet ingesteld voor deze omgeving." };

  let reviewUrl: string;
  try { reviewUrl = getGoogleReviewUrl(); }
  catch { return { ok: false, message: "Stel eerst de officiële GOOGLE_REVIEW_URL in bij Vercel." }; }

  try {
    const content = buildSaleReviewEmail({ fullName: "", reviewUrl }, getAppUrl());
    await waitForResendSlot();
    await sendResendEmail(apiKey, "sale-review-test:" + randomUUID(), {
      from: getEmailSender(),
      to: [parsed.data.recipient.toLowerCase()],
      subject: "[PROEF] " + content.subject,
      html: content.html,
      text: content.text,
      reply_to: "info@thijskooptuwauto.nl",
    });
    return { ok: true, message: "De proefmail is door de verzenddienst geaccepteerd. Controleer de inbox en de reviewknop." };
  } catch {
    return { ok: false, message: "De proefmail kon niet worden verzonden. Controleer de Resend-instellingen." };
  }
}
