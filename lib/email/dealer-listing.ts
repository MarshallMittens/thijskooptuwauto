import "server-only";

import { randomUUID } from "node:crypto";
import { z } from "zod";

import { getEmailSender } from "@/lib/email/sender";
import { completeNotification } from "@/lib/email/notification-queue";
import { deliverNotificationEmail } from "@/lib/operations/outbox";
import { createAdminClient } from "@/lib/supabase/admin";

const notificationSchema = z.object({
  id: z.string().uuid(), event_type: z.literal("listing.published"), entity_type: z.literal("listing"),
  entity_id: z.string().uuid(), recipient: z.string().email(), payload: z.unknown(),
  attempt_count: z.number().int().min(0).max(8), idempotency_key: z.string(),
  status: z.enum(["pending", "failed", "processing"]),
});
const notificationColumns = "id,event_type,entity_type,entity_id,recipient,payload,attempt_count,idempotency_key,status";

/** Delivers only this newly approved listing. Other events and the old backlog are untouched. */
export async function trySendDealerListingNotifications(listingId: string) {
  const result = { sent: 0, failed: 0 };
  if (!z.string().uuid().safeParse(listingId).success || !process.env.RESEND_API_KEY) return result;
  const apiKey = process.env.RESEND_API_KEY;
  const admin = createAdminClient();
  const workerId = randomUUID();
  const dueAt = new Date().toISOString();
  const stopAt = Date.now() + 45_000;
  let cursor: string | null = null;

  while (true) {
    if (Date.now() >= stopAt) return result;
    let query = admin.from("notification_outbox").select(notificationColumns)
      .eq("event_type", "listing.published").eq("entity_type", "listing").eq("entity_id", listingId)
      .in("status", ["pending", "failed"]).lte("next_attempt_at", dueAt).lt("attempt_count", 8)
      .order("id", { ascending: true }).limit(25);
    if (cursor) query = query.gt("id", cursor);
    const { data, error } = await query;
    if (error) throw new Error("dealer_listing_notifications_unavailable");
    const rows = z.array(notificationSchema.extend({ status: z.enum(["pending", "failed"]) })).parse(data);
    if (rows.some(row => row.entity_id !== listingId)) throw new Error("dealer_listing_notification_scope_mismatch");
    if (!rows.length) return result;
    cursor = rows[rows.length - 1].id;

    for (let start = 0; start < rows.length; start += 4) {
      if (Date.now() >= stopAt) return result;
      const completed = await Promise.allSettled(rows.slice(start, start + 4).map(async row => {
        // An atomic compare-and-set shares the existing worker lease and prevents concurrent sends.
        const now = new Date().toISOString();
        const { data: claimed, error: claimError } = await admin.from("notification_outbox")
          .update({ status: "processing", locked_by: workerId, locked_at: now, last_attempt_at: now, attempt_count: row.attempt_count + 1 })
          .eq("id", row.id).eq("event_type", "listing.published").eq("entity_type", "listing").eq("entity_id", listingId)
          .eq("status", row.status).eq("attempt_count", row.attempt_count)
          .lte("next_attempt_at", dueAt).lt("attempt_count", 8)
          .select(notificationColumns).maybeSingle();
        if (claimError) throw new Error("dealer_listing_notification_claim_failed");
        if (!claimed) return; // Another worker owns the row, or it was cancelled meanwhile.
        const item = notificationSchema.extend({ status: z.literal("processing") }).parse(claimed);
        if (item.entity_id !== listingId || item.id !== row.id) throw new Error("dealer_listing_notification_scope_mismatch");
        let sent = false;
        let failure: string | null = null;
        try {
          await deliverNotificationEmail({ ...item, payload: item.payload }, apiKey, getEmailSender(), admin);
          sent = true;
        } catch (error) {
          failure = error instanceof Error && /^[a-z_]+(?:_[0-9]{3})?$/.test(error.message)
            ? error.message.slice(0, 200) : "dealer_listing_delivery_failed";
        }
        await completeNotification(admin, item.id, workerId, sent, failure);
        if (sent) result.sent += 1; else result.failed += 1;
      }));
      if (completed.some(item => item.status === "rejected")) throw new Error("dealer_listing_notification_batch_incomplete");
    }
  }
}
