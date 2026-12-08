import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

export const queuedNotificationSchema = z.object({
  id: z.string().uuid(), event_type: z.string(), entity_type: z.string(), entity_id: z.string().uuid(),
  recipient: z.string().email(), payload: z.unknown(), attempt_count: z.number().int().min(0).max(8),
  idempotency_key: z.string().min(1), status: z.enum(["pending", "failed", "processing", "sent", "cancelled"]),
  created_at: z.string().datetime({ offset: true }).optional(),
});
export const notificationColumns = "id,event_type,entity_type,entity_id,recipient,payload,attempt_count,idempotency_key,status,created_at";
export type QueuedNotification = z.infer<typeof queuedNotificationSchema>;

export function safeDeliveryError(error: unknown) {
  return error instanceof Error && /^[a-z_]+(?:_[0-9]{3})?$/.test(error.message)
    ? error.message.slice(0, 200) : "notification_delivery_failed";
}

export function isPermanentDeliveryFailure(failure: string | null) {
  return failure !== null && ["notification_bundled", "notification_duplicate_loss", "notification_invalid", "notification_unsupported", "notification_test_disabled", "notification_not_eligible", "dealer_listing_invalid_notification", "dealer_listing_not_eligible", "application_confirmation_invalid", "application_confirmation_not_eligible", "sale_review_invalid", "sale_review_not_eligible"].includes(failure);
}

export async function claimNotification(admin: SupabaseClient, row: QueuedNotification, workerId: string, dueAt: string, startedAt?: string) {
  if (!["pending", "failed"].includes(row.status) || row.attempt_count >= 8) return null;
  const now = new Date().toISOString();
  let query = admin.from("notification_outbox")
    .update({ status: "processing", locked_by: workerId, locked_at: now, last_attempt_at: now, attempt_count: row.attempt_count + 1 })
    .eq("id", row.id).eq("event_type", row.event_type).eq("entity_type", row.entity_type).eq("entity_id", row.entity_id)
    .eq("idempotency_key", row.idempotency_key).eq("status", row.status).eq("attempt_count", row.attempt_count)
    .lte("next_attempt_at", dueAt).lt("attempt_count", 8);
  if (startedAt) query = query.gte("created_at", startedAt);
  const { data, error } = await query.select(notificationColumns).maybeSingle();
  if (error) throw new Error("notification_claim_failed");
  if (!data) return null;
  const claimed = queuedNotificationSchema.extend({ status: z.literal("processing") }).parse(data);
  if (claimed.id !== row.id || claimed.event_type !== row.event_type || claimed.entity_type !== row.entity_type
    || claimed.entity_id !== row.entity_id || claimed.idempotency_key !== row.idempotency_key
    || claimed.attempt_count !== row.attempt_count + 1) throw new Error("notification_scope_mismatch");
  return claimed;
}

export async function completeNotification(admin: SupabaseClient, id: string, workerId: string, sent: boolean, failure: string | null) {
  if (isPermanentDeliveryFailure(failure)) {
    const { data, error } = await admin.from("notification_outbox")
      .update({ status: "cancelled", last_error: failure, locked_by: null, locked_at: null })
      .eq("id", id).eq("status", "processing").eq("locked_by", workerId).select("id").maybeSingle();
    if (error || !data) throw new Error("notification_completion_failed");
    return;
  }
  const { error } = await admin.rpc("complete_notification_delivery", {
    p_notification_id: id, p_worker_id: workerId, p_sent: sent, p_error: failure,
  });
  if (error) throw new Error("notification_completion_failed");
}
