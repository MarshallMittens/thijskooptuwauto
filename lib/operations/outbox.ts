import "server-only";

import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";

import { getOperationsConfig } from "@/lib/env";
import { loadApplicationConfirmationEmail } from "@/lib/email/application-confirmation-content";
import { loadDealerListingEmail } from "@/lib/email/dealer-listing-content";
import { loadInternalApplicationEmail } from "@/lib/email/internal-application";
import { loadNotificationContent } from "@/lib/email/notification-content";
import { claimNotification, completeNotification, isPermanentDeliveryFailure, notificationColumns, queuedNotificationSchema, safeDeliveryError } from "@/lib/email/notification-queue";
import { sendResendEmail, waitForResendSlot } from "@/lib/email/resend";
import { createAdminClient } from "@/lib/supabase/admin";

export type NotificationDeliveryItem = Omit<z.infer<typeof queuedNotificationSchema>, "status" | "payload"> & { payload: unknown };

export async function deliverNotificationEmail(item: NotificationDeliveryItem, apiKey: string, from: string, admin: SupabaseClient) {
  if (item.event_type === "application.received" && (item.entity_type !== "application" || item.idempotency_key !== `application.received:${item.entity_id}`)) {
    throw new Error("application_confirmation_invalid");
  }
  await waitForResendSlot();
  const content = item.event_type === "application.received"
    ? await loadApplicationConfirmationEmail(admin, item.entity_id, item.payload, item.recipient)
    : item.event_type === "listing.published"
      ? await loadDealerListingEmail(admin, item)
      : item.event_type === "application.internal_received"
        ? await loadInternalApplicationEmail(admin,item)
        : await loadNotificationContent(admin, item);
  await sendResendEmail(apiKey, item.idempotency_key, {
    from, to: [item.recipient], ...content, reply_to: "info@thijskooptuwauto.nl",
  });
}

export async function runOutboxBatch(limit = 25) {
  const config = getOperationsConfig();
  if (!config.deliveryEnabled || !config.deliveryStartedAt) throw new Error("outbox_delivery_disabled");
  const admin = createAdminClient();
  const workerId = randomUUID();
  const batchLimit = Number.isFinite(limit) ? Math.min(25, Math.max(1, Math.trunc(limit))) : 25;
  const dueAt = new Date().toISOString();
  const stopAt = Date.now() + 230_000;
  const { data: runId, error: runError } = await admin.rpc("start_operation_run", { p_operation_type: "outbox_delivery", p_worker_id: workerId });
  if (runError || !runId) throw new Error("outbox_run_unavailable");
  let processed = 0;
  let failed = 0;
  let cancelled = 0;
  try {
    // Recovery is forward-only too: historical processing rows must not become eligible.
    const { error: recoveryError } = await admin.from("notification_outbox")
      .update({ status: "failed", locked_at: null, locked_by: null, last_error: "worker_lease_expired", next_attempt_at: dueAt })
      .eq("status", "processing").lt("locked_at", new Date(Date.now() - 15 * 60 * 1000).toISOString())
      .gte("created_at", config.deliveryStartedAt);
    if (recoveryError) throw new Error("outbox_recovery_failed");
    const { data, error } = await admin.from("notification_outbox").select(`${notificationColumns},created_at`)
      .in("status", ["pending", "failed"]).lte("next_attempt_at", dueAt).lt("attempt_count", 8)
      .gte("created_at", config.deliveryStartedAt).order("created_at", { ascending: true }).order("id", { ascending: true }).limit(batchLimit);
    if (error) throw new Error("outbox_batch_unavailable");
    const parsed = z.array(queuedNotificationSchema.extend({ status: z.enum(["pending", "failed"]), created_at: z.string().datetime({ offset: true }) })).safeParse(data);
    if (!parsed.success || parsed.data.some(item => Date.parse(item.created_at) < Date.parse(config.deliveryStartedAt!))) throw new Error("outbox_invalid_batch");
    for (const row of parsed.data) {
      if (Date.now() >= stopAt) break;
      // Claim immediately before delivery, rather than leaving an entire batch leased during IO.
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
      processed += 1;
      if (!sent) {
        if (isPermanentDeliveryFailure(failure)) cancelled += 1;
        else failed += 1;
      }
    }
    const { error: finishError } = await admin.rpc("finish_operation_run", {
      p_run_id: runId, p_status: failed ? "completed_with_errors" : "completed", p_processed: processed, p_failed: failed,
      p_details: { delivery: "resend", batchLimit, cancelled, forwardOnly: true },
    });
    if (finishError) throw new Error("outbox_completion_failed");
    return { processed, failed, cancelled };
  } catch (error) {
    await admin.rpc("finish_operation_run", {
      p_run_id: runId, p_status: "failed", p_processed: processed, p_failed: failed,
      p_details: { error: safeDeliveryError(error), cancelled },
    });
    throw error;
  }
}
