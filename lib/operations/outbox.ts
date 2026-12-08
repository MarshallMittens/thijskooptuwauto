import "server-only";

import { randomUUID } from "node:crypto";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";

import { getOperationsConfig } from "@/lib/env";
import { loadApplicationConfirmationEmail } from "@/lib/email/application-confirmation-content";
import { loadDealerListingEmail } from "@/lib/email/dealer-listing-content";
import { loadInternalApplicationEmail } from "@/lib/email/internal-application";
import { enqueueInternalWinnerNotification, INTERNAL_WINNER_EVENT, loadInternalWinnerEmail } from "@/lib/email/internal-winner";
import { loadNotificationContent } from "@/lib/email/notification-content";
import { SALE_REVIEW_EVENT, loadSaleReviewEmail } from "@/lib/email/sale-review";
import { assertCanonicalOutbidLoss, bundleParticipantOutbid, enqueueEndingReminders, isParticipantFanout } from "@/lib/email/auction-notification-policy";
import { claimNotification, completeNotification, isPermanentDeliveryFailure, notificationColumns, queuedNotificationSchema, safeDeliveryError } from "@/lib/email/notification-queue";
import { sendResendEmail, waitForResendSlot } from "@/lib/email/resend";
import { createAdminClient } from "@/lib/supabase/admin";

export type NotificationDeliveryItem = Omit<z.infer<typeof queuedNotificationSchema>, "status" | "payload"> & { payload: unknown };

export async function deliverNotificationEmail(item: NotificationDeliveryItem, apiKey: string, from: string, admin: SupabaseClient) {
  if (item.event_type === "application.received" && (item.entity_type !== "application" || item.idempotency_key !== `application.received:${item.entity_id}`)) {
    throw new Error("application_confirmation_invalid");
  }
  if (item.event_type === "bid.outbid") {
    if (isParticipantFanout(item.payload)) {
      // Validate participation and recipient before deriving a queued digest.
      await loadNotificationContent(admin, item);
      await bundleParticipantOutbid(admin, item);
      throw new Error("notification_bundled");
    }
    await assertCanonicalOutbidLoss(admin, item);
  }
  if (item.event_type === SALE_REVIEW_EVENT && process.env.REVIEW_REQUESTS_ENABLED !== "true") {
    throw new Error("sale_review_disabled");
  }
  // Persist the independent staff notice before attempting dealer delivery.
  // If enqueue fails the source remains retryable; if dealer delivery fails the
  // staff notice already exists and can be processed independently.
  if (item.event_type === "bid_round.winner_reserved") await enqueueInternalWinnerNotification(admin, item);
  await waitForResendSlot();
  const content = item.event_type === SALE_REVIEW_EVENT
    ? await loadSaleReviewEmail(admin, item)
    : item.event_type === "application.received"
    ? await loadApplicationConfirmationEmail(admin, item.entity_id, item.payload, item.recipient)
    : item.event_type === "listing.published"
      ? await loadDealerListingEmail(admin, item)
      : item.event_type === "application.internal_received"
        ? await loadInternalApplicationEmail(admin,item)
        : item.event_type === INTERNAL_WINNER_EVENT
          ? await loadInternalWinnerEmail(admin, item)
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
  let reminderEnqueueFailed = false;
  try {
    try { await enqueueEndingReminders(admin, config.deliveryStartedAt); }
    catch { reminderEnqueueFailed = true; }
    // Recovery is forward-only too: historical processing rows must not become eligible.
    const { error: recoveryError } = await admin.from("notification_outbox")
      .update({ status: "failed", locked_at: null, locked_by: null, last_error: "worker_lease_expired", next_attempt_at: dueAt })
      .eq("status", "processing").lt("locked_at", new Date(Date.now() - 15 * 60 * 1000).toISOString())
      .gte("created_at", config.deliveryStartedAt);
    if (recoveryError) throw new Error("outbox_recovery_failed");
    const priority = ["bid_round.ending_reminder", "bid_round.winner_reserved", INTERNAL_WINNER_EVENT];
    const dueQuery = () => admin.from("notification_outbox").select(notificationColumns)
      .in("status", ["pending", "failed"]).lte("next_attempt_at", dueAt).lt("attempt_count", 8)
      .gte("created_at", config.deliveryStartedAt!).order("created_at", { ascending: true }).order("id", { ascending: true });
    const batchSchema = z.array(queuedNotificationSchema.extend({ status: z.enum(["pending", "failed"]), created_at: z.string().datetime({ offset: true }) }));
    const urgentResult = await dueQuery().in("event_type", priority).limit(batchLimit);
    const urgent = batchSchema.safeParse(urgentResult.data);
    if (urgentResult.error || !urgent.success) throw new Error("outbox_batch_unavailable");
    const remainingLimit = batchLimit - urgent.data.length;
    const excluded = config.reviewRequestsEnabled ? priority : [...priority, SALE_REVIEW_EVENT];
    const otherResult = remainingLimit ? await dueQuery().not("event_type", "in", `(${excluded.join(",")})`).limit(remainingLimit) : { data: [], error: null };
    const other = batchSchema.safeParse(otherResult.data);
    if (otherResult.error || !other.success) throw new Error("outbox_batch_unavailable");
    const rows = [...urgent.data, ...other.data];
    if (rows.some(item => Date.parse(item.created_at) < Date.parse(config.deliveryStartedAt!))) throw new Error("outbox_invalid_batch");
    for (const row of rows) {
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
      p_run_id: runId, p_status: failed || reminderEnqueueFailed ? "completed_with_errors" : "completed", p_processed: processed, p_failed: failed,
      p_details: { delivery: "resend", batchLimit, cancelled, forwardOnly: true, reminderEnqueueFailed },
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
