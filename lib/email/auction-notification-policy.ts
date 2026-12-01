import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { QueuedNotification } from "./notification-queue";

const uuid = z.string().uuid();
const timestamp = z.string().datetime({ offset: true });
const outbidPayload = z.object({ bid_round_id: uuid, listing_id: uuid, participant_fanout: z.boolean().optional() });
type OutbidSource = Pick<QueuedNotification, "id" | "entity_id" | "entity_type" | "event_type" | "payload" | "recipient" | "idempotency_key" | "created_at">;
const TEN_MINUTES = 10 * 60_000;
const FIVE_MINUTES = 5 * 60_000;

function sourceScope(item: OutbidSource) {
  const payload = outbidPayload.safeParse(item.payload);
  const parts = item.idempotency_key.split(":");
  const company = uuid.safeParse(parts[2]);
  const created = timestamp.safeParse(item.created_at);
  if (item.event_type !== "bid.outbid" || item.entity_type !== "bid" || !payload.success || !company.success || !created.success
    || parts.length !== 3 || parts[0] !== "bid.outbid" || parts[1] !== item.entity_id || !uuid.safeParse(item.entity_id).success) throw new Error("notification_invalid");
  return { roundId: payload.data.bid_round_id, listingId: payload.data.listing_id, companyId: company.data, createdAt: created.data };
}
export function isParticipantFanout(payload: unknown): boolean {
  return typeof payload === "object" && payload !== null && "participant_fanout" in payload && payload.participant_fanout === true;
}

// The original SQL uses transaction time for outbox.created_at. Coalesce
// multiple automatic counterbids committed in the same transaction. A later
// committed loss still gets its own urgent notification.
async function canonicalLoss(admin: SupabaseClient, item: OutbidSource) {
  const scope = sourceScope(item);
  const { data, error } = await admin.from("notification_outbox").select("id")
    .eq("event_type", "bid.outbid").eq("entity_type", "bid")
    .eq("payload->>bid_round_id", scope.roundId).eq("created_at", scope.createdAt)
    .like("idempotency_key", `bid.outbid:%:${scope.companyId}`)
    .is("payload->>participant_fanout", null)
    .order("id", { ascending: true }).limit(1).maybeSingle();
  if (error) throw new Error("notification_data_unavailable");
  const parsed = z.object({ id: uuid }).nullable().safeParse(data);
  if (!parsed.success) throw new Error("notification_data_unavailable");
  return parsed.data?.id ?? null;
}
export async function assertCanonicalOutbidLoss(admin: SupabaseClient, item: OutbidSource) {
  if (isParticipantFanout(item.payload) || await canonicalLoss(admin, item) !== item.id) throw new Error("notification_duplicate_loss");
}
const digestSchema = z.object({
  id: uuid, status: z.enum(["pending", "failed", "processing", "sent", "cancelled"]),
  attempt_count: z.number().int().nonnegative(), created_at: timestamp, last_attempt_at: timestamp.nullable(), sent_at: timestamp.nullable(),
});

/** Unique predecessor-based keys serialize the next digest even with overlapping
 * workers. The existing active digest reads the latest amount at delivery.
 * A new digest cannot be due until ten minutes after the preceding one.
 */
export async function bundleParticipantOutbid(admin: SupabaseClient, item: OutbidSource) {
  if (!isParticipantFanout(item.payload)) throw new Error("notification_invalid");
  const scope = sourceScope(item);
  // A former leader already gets the urgent mail for this transaction.
  if (await canonicalLoss(admin, item)) return;
  const { data, error } = await admin.from("notification_outbox")
    .select("id,status,attempt_count,created_at,last_attempt_at,sent_at")
    .eq("event_type", "bid_round.outbid_digest").eq("entity_type", "bid_round").eq("entity_id", scope.roundId)
    .eq("payload->>company_id", scope.companyId).order("created_at", { ascending: false }).order("id", { ascending: false }).limit(1).maybeSingle();
  const prior = digestSchema.nullable().safeParse(data);
  if (error || !prior.success) throw new Error("notification_data_unavailable");
  const previous = prior.data;
  if (previous && (previous.status === "processing" || (["pending", "failed"].includes(previous.status) && previous.attempt_count < 8))) return;
  const eventTime = Date.parse(scope.createdAt);
  const handledAt = previous ? Date.parse(previous.sent_at ?? previous.last_attempt_at ?? previous.created_at) : null;
  if (handledAt !== null && eventTime <= handledAt) return;
  const predecessor = previous?.id ?? "first";
  const due = Math.max(Date.now(), eventTime + TEN_MINUTES, handledAt === null ? 0 : handledAt + TEN_MINUTES);
  const { error: insertError } = await admin.from("notification_outbox").upsert({
    event_type: "bid_round.outbid_digest", entity_type: "bid_round", entity_id: scope.roundId, recipient: item.recipient,
    payload: { company_id: scope.companyId, bid_round_id: scope.roundId, listing_id: scope.listingId, source_bid_id: item.entity_id, predecessor },
    idempotency_key: `bid_round.outbid_digest:${scope.roundId}:${scope.companyId}:${predecessor}`,
    next_attempt_at: new Date(due).toISOString(),
  }, { onConflict: "idempotency_key", ignoreDuplicates: true, defaultToNull: false });
  if (insertError) throw new Error("notification_digest_enqueue_failed");
}

const roundSchema = z.object({ id: uuid, listing_id: uuid, starts_at: timestamp, ends_at: timestamp });
const participantSchema = z.object({ id: uuid, email: z.string().email() });
const PAGE_SIZE = 100;

/** Enqueue ahead of the deadline. The existing queue lease and unique key make
 * this safe under repeated and concurrent worker runs. No recipient is chosen
 * from browser input. The content loader checks the current winner again.
 */
export async function enqueueEndingReminders(admin: SupabaseClient, startedAt: string, observedAt = Date.now()) {
  const now = new Date(observedAt).toISOString();
  const lookahead = new Date(observedAt + 2 * FIVE_MINUTES).toISOString();
  let roundCursor: string | null = null;
  for (;;) {
    let query = admin.from("bid_rounds").select("id,listing_id,starts_at,ends_at")
      .eq("status", "active").eq("outcome_status", "pending")
      .gte("starts_at", startedAt).lte("starts_at", now).gt("ends_at", now).lte("ends_at", lookahead)
      .order("id", { ascending: true }).limit(PAGE_SIZE);
    if (roundCursor) query = query.gt("id", roundCursor);
    const result = await query;
    const rounds = z.array(roundSchema).safeParse(result.data);
    if (result.error || !rounds.success) throw new Error("notification_reminder_rounds_unavailable");
    for (const round of rounds.data) {
      // Do not turn old, closed or far-future rounds into new notifications.
      if (Date.parse(round.starts_at) < Date.parse(startedAt) || Date.parse(round.starts_at) > observedAt
        || Date.parse(round.ends_at) <= observedAt || Date.parse(round.ends_at) > Date.parse(lookahead)) throw new Error("notification_reminder_scope_invalid");
      let companyCursor: string | null = null;
      for (;;) {
        // Empty inner embed selects distinct company rows, not thousands of bids.
        let companiesQuery = admin.from("companies").select("id,email,bids!inner()").eq("status", "approved")
          .eq("bids.bid_round_id", round.id).order("id", { ascending: true }).limit(PAGE_SIZE);
        if (companyCursor) companiesQuery = companiesQuery.gt("id", companyCursor);
        const result = await companiesQuery;
        const companies = z.array(participantSchema).safeParse(result.data);
        if (result.error || !companies.success) throw new Error("notification_reminder_participants_unavailable");
        if (companies.data.length) {
          const due = new Date(Date.parse(round.ends_at) - FIVE_MINUTES).toISOString();
          const rows = companies.data.map(company => ({
            event_type: "bid_round.ending_reminder", entity_type: "bid_round", entity_id: round.id, recipient: company.email,
            payload: { company_id: company.id, bid_round_id: round.id, listing_id: round.listing_id },
            idempotency_key: `bid_round.ending_reminder:${round.id}:${company.id}`, next_attempt_at: due,
          }));
          const { error } = await admin.from("notification_outbox").upsert(rows, { onConflict: "idempotency_key", ignoreDuplicates: true, defaultToNull: false });
          if (error) throw new Error("notification_reminder_enqueue_failed");
        }
        if (companies.data.length < PAGE_SIZE) break;
        companyCursor = companies.data[companies.data.length - 1].id;
      }
    }
    if (rounds.data.length < PAGE_SIZE) break;
    roundCursor = rounds.data[rounds.data.length - 1].id;
  }
}
