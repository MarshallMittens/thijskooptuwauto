import "server-only";

import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { claimNotification, completeNotification, notificationColumns, queuedNotificationSchema, safeDeliveryError } from "@/lib/email/notification-queue";
import { getEmailSender } from "@/lib/email/sender";
import { deliverNotificationEmail } from "@/lib/operations/outbox";

/** The immediate send and scheduled recovery use the same lease and provider idempotency key. */
export async function trySendScopedNotification(admin: SupabaseClient, eventType: "application.received" | "bid.placed", entityType: "application" | "bid", entityId: string) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return { sent: false, reason: "not_configured" } as const;
  if (!z.string().uuid().safeParse(entityId).success) return { sent: false, reason: "invalid_entity" } as const;
  try {
    const { data, error } = await admin.from("notification_outbox").select(notificationColumns)
      .eq("event_type", eventType).eq("entity_type", entityType).eq("entity_id", entityId).maybeSingle();
    const parsed = queuedNotificationSchema.safeParse(data);
    if (error || !parsed.success) return { sent: false, reason: "outbox_unavailable" } as const;
    const row = parsed.data;
    if (row.event_type !== eventType || row.entity_type !== entityType || row.entity_id !== entityId
      || row.idempotency_key !== `${eventType}:${entityId}`) return { sent: false, reason: "outbox_unavailable" } as const;
    if (row.status === "sent") return { sent: true } as const;
    const workerId = randomUUID();
    const item = await claimNotification(admin, row, workerId, new Date().toISOString());
    if (!item) return { sent: false, reason: "not_due_or_owned" } as const;
    let sent = false;
    let failure: string | null = null;
    try {
      await deliverNotificationEmail({ ...item, payload: item.payload }, apiKey, getEmailSender(), admin);
      sent = true;
    } catch (error) {
      failure = safeDeliveryError(error);
    }
    await completeNotification(admin, item.id, workerId, sent, failure);
    return sent ? { sent: true } as const : { sent: false, reason: "send_failed" } as const;
  } catch {
    // Submission/bid success is independent of the durable mail queue; recovery owns retries.
    return { sent: false, reason: "outbox_unavailable" } as const;
  }
}
