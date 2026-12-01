import "server-only";

import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getOperationsConfig } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { claimNotification, completeNotification, notificationColumns, queuedNotificationSchema, safeDeliveryError } from "./notification-queue";
import { deliverNotificationEmail } from "@/lib/operations/outbox";

/** Best-effort immediate dispatch after a successful manual or proxy bid.
 * The scheduled worker recovers unsent rows, using exactly the same lease.
 */
export async function trySendUrgentOutbidForRound(roundId: string) {
  if (!z.string().uuid().safeParse(roundId).success) return;
  try {
    const config = getOperationsConfig();
    if (!config.deliveryEnabled || !config.deliveryStartedAt) return;
    const admin = createAdminClient();
    const workerId = randomUUID();
    const dueAt = new Date().toISOString();
    const stopAt = Date.now() + 30_000;
    const { data, error } = await admin.from("notification_outbox").select(notificationColumns)
      .eq("event_type", "bid.outbid").eq("entity_type", "bid").eq("payload->>bid_round_id", roundId)
      .is("payload->>participant_fanout", null).in("status", ["pending", "failed"])
      .gte("created_at", config.deliveryStartedAt).lte("next_attempt_at", dueAt).lt("attempt_count", 8)
      .order("created_at", { ascending: true }).order("id", { ascending: true }).limit(25);
    const parsed = z.array(queuedNotificationSchema).safeParse(data);
    if (error || !parsed.success) return;
    for (const row of parsed.data) {
      if (Date.now() >= stopAt) return;
      const payload = z.object({ bid_round_id: z.literal(roundId), participant_fanout: z.undefined() }).safeParse(row.payload);
      if (row.event_type !== "bid.outbid" || row.entity_type !== "bid" || !payload.success || !row.created_at
        || Date.parse(row.created_at) < Date.parse(config.deliveryStartedAt)) continue;
      const item = await claimNotification(admin, row, workerId, dueAt, config.deliveryStartedAt);
      if (!item) continue;
      let sent = false;
      let failure: string | null = null;
      try {
        await deliverNotificationEmail({ ...item, payload: item.payload }, config.resendApiKey, config.resendFromEmail, admin);
        sent = true;
      } catch (error) {
        failure = safeDeliveryError(error);
      }
      await completeNotification(admin, item.id, workerId, sent, failure);
    }
  } catch {
    // A mail or queue error must never undo a committed bid.
  }
}
