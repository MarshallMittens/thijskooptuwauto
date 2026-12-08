import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { getAppUrl } from "@/lib/config/app-url";
import { buildSaleReviewEmail } from "@/lib/email/sale-review-template";

export const SALE_REVIEW_EVENT = "application.sale_review_request";
const oneDayMs = 24 * 60 * 60 * 1000;
const uuid = z.string().uuid();
const applicationSchema = z.object({
  id: uuid,
  status: z.string(),
  sold_at: z.string().datetime({ offset: true }).nullable(),
  seller_contact_id: uuid.nullable(),
});
const contactSchema = z.object({
  id: uuid,
  full_name: z.string(),
  email: z.string().trim().email(),
});

type SaleReviewItem = {
  event_type: string;
  entity_type: string;
  entity_id: string;
  recipient: string;
  idempotency_key: string;
  payload: unknown;
};

/** The owner must copy the real direct review URL from Google Business Profile. */
export function getGoogleReviewUrl() {
  const value = process.env.GOOGLE_REVIEW_URL?.trim();
  if (!value) throw new Error("sale_review_not_configured");
  let url: URL;
  try { url = new URL(value); } catch { throw new Error("sale_review_not_configured"); }
  if (url.protocol !== "https:" || url.username || url.password || ![
    "g.page", "www.google.com", "google.com", "search.google.com", "maps.app.goo.gl",
  ].includes(url.hostname.toLowerCase())) throw new Error("sale_review_not_configured");
  return url.toString();
}

async function currentSale(admin: SupabaseClient, id: string) {
  const result = await admin.from("applications")
    .select("id,status,sold_at,seller_contact_id").eq("id", id).maybeSingle();
  if (result.error) throw new Error("sale_review_data_unavailable");
  const parsed = applicationSchema.safeParse(result.data);
  if (!parsed.success || parsed.data.id !== id || parsed.data.status !== "closed"
    || !parsed.data.sold_at || !parsed.data.seller_contact_id) throw new Error("sale_review_not_eligible");
  return parsed.data;
}

async function saleContact(admin: SupabaseClient, contactId: string) {
  const result = await admin.from("seller_contacts")
    .select("id,full_name,email").eq("id", contactId).maybeSingle();
  if (result.error) throw new Error("sale_review_data_unavailable");
  const parsed = contactSchema.safeParse(result.data);
  if (!parsed.success || parsed.data.id !== contactId) throw new Error("sale_review_not_eligible");
  return parsed.data;
}

/** One durable queue entry per real sale; Resend and the outbox share the same idempotency key. */
export async function enqueueSaleReviewRequest(admin: SupabaseClient, applicationId: string) {
  if (!uuid.safeParse(applicationId).success) throw new Error("sale_review_invalid");
  const application = await currentSale(admin, applicationId);
  const contact = await saleContact(admin, application.seller_contact_id!);
  const dueAt = new Date(Date.parse(application.sold_at!) + oneDayMs).toISOString();
  const { error } = await admin.from("notification_outbox").upsert({
    event_type: SALE_REVIEW_EVENT,
    entity_type: "application",
    entity_id: application.id,
    recipient: contact.email.trim().toLowerCase(),
    payload: { application_id: application.id },
    idempotency_key: SALE_REVIEW_EVENT + ":" + application.id,
    next_attempt_at: dueAt,
  }, { onConflict: "idempotency_key", ignoreDuplicates: true });
  if (error) throw new Error("sale_review_enqueue_failed");
  return { dueAt };
}

/** Recheck the sale and the current recipient immediately before sending. */
export async function loadSaleReviewEmail(admin: SupabaseClient, item: SaleReviewItem) {
  if (item.event_type !== SALE_REVIEW_EVENT || item.entity_type !== "application"
    || !uuid.safeParse(item.entity_id).success
    || item.idempotency_key !== SALE_REVIEW_EVENT + ":" + item.entity_id
    || !z.object({ application_id: z.literal(item.entity_id) }).strict().safeParse(item.payload).success
    || !z.string().email().safeParse(item.recipient).success) throw new Error("sale_review_invalid");
  const sale = await currentSale(admin, item.entity_id);
  if (Date.now() < Date.parse(sale.sold_at!) + oneDayMs) throw new Error("sale_review_not_due");
  const contact = await saleContact(admin, sale.seller_contact_id!);
  if (contact.email.trim().toLowerCase() !== item.recipient.trim().toLowerCase()) {
    throw new Error("sale_review_not_eligible");
  }
  return buildSaleReviewEmail({
    fullName: contact.full_name,
    reviewUrl: getGoogleReviewUrl(),
  }, getAppUrl());
}
