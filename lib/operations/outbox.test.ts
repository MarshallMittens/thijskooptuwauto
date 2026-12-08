import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ config: vi.fn(), admin: vi.fn(), customer: vi.fn(), dealer: vi.fn(), generic: vi.fn(), send: vi.fn(), wait: vi.fn(), reminders: vi.fn(), canonical: vi.fn(), bundle: vi.fn(), fanout: vi.fn(), enqueueWinner: vi.fn(), internalWinner: vi.fn(), review: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({ getOperationsConfig: mocks.config }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: mocks.admin }));
vi.mock("@/lib/email/application-confirmation-content", () => ({ loadApplicationConfirmationEmail: mocks.customer }));
vi.mock("@/lib/email/dealer-listing-content", () => ({ loadDealerListingEmail: mocks.dealer }));
vi.mock("@/lib/email/notification-content", () => ({ loadNotificationContent: mocks.generic }));
vi.mock("@/lib/email/sale-review", () => ({ SALE_REVIEW_EVENT: "application.sale_review_request", loadSaleReviewEmail: mocks.review }));
vi.mock("@/lib/email/internal-winner", () => ({ INTERNAL_WINNER_EVENT: "bid_round.internal_winner_reserved", enqueueInternalWinnerNotification: mocks.enqueueWinner, loadInternalWinnerEmail: mocks.internalWinner }));
vi.mock("@/lib/email/auction-notification-policy", () => ({ enqueueEndingReminders: mocks.reminders, assertCanonicalOutbidLoss: mocks.canonical, bundleParticipantOutbid: mocks.bundle, isParticipantFanout: mocks.fanout }));
vi.mock("@/lib/email/resend", () => ({ sendResendEmail: mocks.send, waitForResendSlot: mocks.wait }));

import { deliverNotificationEmail, runOutboxBatch } from "./outbox";
import { trySendApplicationConfirmation } from "../email/application-confirmation";
import { notificationTestDatabase, testEntityId, testNotification, testNow } from "../email/notification-test-database";

const cutoff = "2026-11-29T11:00:00.000Z";
const config = { deliveryEnabled: true, deliveryStartedAt: cutoff, resendApiKey: "test-key", resendFromEmail: "Test <sender@example.test>", jobSecret: "x".repeat(32), reviewRequestsEnabled: false };

describe("scheduled forward-only mail recovery", () => {
  beforeEach(() => {
    vi.resetAllMocks(); vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(testNow);
    mocks.config.mockReturnValue(config);
    for (const load of [mocks.customer, mocks.dealer, mocks.generic, mocks.internalWinner, mocks.review]) load.mockResolvedValue({ subject: "Test", html: "<p>Test</p>", text: "Test" });
    mocks.send.mockResolvedValue("30000000-0000-4000-8000-000000000001");
    mocks.wait.mockResolvedValue(undefined);
    mocks.reminders.mockResolvedValue(undefined);
    mocks.canonical.mockResolvedValue(undefined);
    mocks.bundle.mockResolvedValue(undefined);
    mocks.enqueueWinner.mockResolvedValue(undefined);
    mocks.fanout.mockImplementation(payload => payload?.participant_fanout === true);
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); });

  it("never sends or recovers the historical backlog, while recovering an expired new lease", async () => {
    const historic = [testNotification(1, { created_at: "2026-11-28T12:00:00.000Z" }), testNotification(2, { status: "processing", locked_at: "2026-11-28T12:00:00.000Z", created_at: "2026-11-28T12:00:00.000Z" })];
    const db = notificationTestDatabase([...historic, testNotification(3), testNotification(4, { status: "processing", attempt_count: 1, locked_at: "2026-11-29T11:00:00.000Z" }), testNotification(5, { status: "processing", locked_at: "2026-11-29T11:59:00.000Z" })]);
    mocks.admin.mockReturnValue(db.admin);
    expect(await runOutboxBatch()).toEqual({ processed: 2, failed: 0, cancelled: 0 });
    expect(db.rows.slice(0, 2)).toEqual(historic);
    expect(db.rows[2].status).toBe("sent"); expect(db.rows[3]).toMatchObject({ status: "sent", attempt_count: 2 });
    expect(db.rows[4].status).toBe("processing");
    expect(mocks.send).toHaveBeenCalledTimes(2);
    expect(db.statements.filter(statement => statement.patch).every(statement => statement.patch?.status !== "processing" || statement.filters.some(filter => filter.operation === "gte" && filter.column === "created_at" && filter.value === cutoff))).toBe(true);
  });

  it("bundles fanout events without a provider call and keeps direct losses immediate", async () => {
    const db = notificationTestDatabase([
      testNotification(1, { event_type: "bid.outbid", entity_type: "bid", payload: { participant_fanout: true } }),
      testNotification(2, { event_type: "bid.outbid", entity_type: "bid", payload: {} }),
    ]);
    mocks.admin.mockReturnValue(db.admin);
    expect(await runOutboxBatch()).toEqual({ processed: 2, failed: 0, cancelled: 1 });
    expect(mocks.bundle).toHaveBeenCalledOnce();
    expect(mocks.canonical).toHaveBeenCalledOnce();
    expect(mocks.send).toHaveBeenCalledOnce();
    expect(db.rows[0]).toMatchObject({ status: "cancelled", last_error: "notification_bundled" });
    expect(db.rows[1].status).toBe("sent");
  });
  it("prioritizes ending reminders and winner messages over ordinary mail", async () => {
    const db = notificationTestDatabase([testNotification(1), testNotification(2, { event_type: "bid_round.ending_reminder" }), testNotification(3, { event_type: "bid_round.winner_reserved" })]);
    mocks.admin.mockReturnValue(db.admin);
    expect(await runOutboxBatch(2)).toEqual({ processed: 2, failed: 0, cancelled: 0 });
    expect(db.rows.map(row => row.status)).toEqual(["pending", "sent", "sent"]);
  });
  it("queues a separate internal winner message before attempting delivery to the dealer", async () => {
    const row = testNotification(1, { event_type: "bid_round.winner_reserved", entity_type: "bid_round" });
    const db = notificationTestDatabase([row]);
    mocks.admin.mockReturnValue(db.admin);
    const calls: string[] = [];
    mocks.enqueueWinner.mockImplementation(async () => { calls.push("enqueue"); });
    mocks.send.mockImplementation(async () => { calls.push("send"); throw new Error("resend_status_429"); });
    expect(await runOutboxBatch()).toEqual({ processed: 1, failed: 1, cancelled: 0 });
    expect(calls).toEqual(["enqueue", "send"]);
    expect(mocks.enqueueWinner).toHaveBeenCalledWith(db.admin, expect.objectContaining({ id: row.id }));
  });
  it("retries the winner source if the internal outbox row cannot be saved", async () => {
    const db = notificationTestDatabase([testNotification(1, { event_type: "bid_round.winner_reserved", entity_type: "bid_round" })]);
    mocks.admin.mockReturnValue(db.admin);
    mocks.enqueueWinner.mockRejectedValue(new Error("notification_internal_winner_enqueue_failed"));
    expect(await runOutboxBatch()).toEqual({ processed: 1, failed: 1, cancelled: 0 });
    expect(db.rows[0].last_error).toBe("notification_internal_winner_enqueue_failed");
    expect(mocks.send).not.toHaveBeenCalled();
  });
  it("uses the dedicated private renderer only for the separate internal message", async () => {
    const item = testNotification(1, { event_type: "bid_round.internal_winner_reserved", entity_type: "bid_round", recipient: "info@thijskooptuwauto.nl" });
    const db = notificationTestDatabase([item]);
    mocks.admin.mockReturnValue(db.admin);
    expect(await runOutboxBatch()).toEqual({ processed: 1, failed: 0, cancelled: 0 });
    expect(mocks.internalWinner).toHaveBeenCalledOnce();
    expect(mocks.generic).not.toHaveBeenCalled();
    expect(mocks.enqueueWinner).not.toHaveBeenCalled();
    expect(mocks.send).toHaveBeenCalledWith("test-key", item.idempotency_key, expect.objectContaining({ to: ["info@thijskooptuwauto.nl"] }));
  });
  it("continues other mail if reminder generation fails", async () => {
    mocks.reminders.mockRejectedValue(new Error("unavailable"));
    const db = notificationTestDatabase([testNotification()]);
    mocks.admin.mockReturnValue(db.admin);
    await runOutboxBatch();
    expect(mocks.send).toHaveBeenCalledOnce();
    expect(db.rpc).toHaveBeenCalledWith("finish_operation_run", expect.objectContaining({ p_status: "completed_with_errors", p_details: expect.objectContaining({ reminderEnqueueFailed: true }) }));
  });
  it("allows one send when two workers overlap", async () => {
    const db = notificationTestDatabase([testNotification()]); mocks.admin.mockReturnValue(db.admin);
    const results = await Promise.all([runOutboxBatch(), runOutboxBatch()]);
    expect(results.reduce((sum, value) => sum + value.processed, 0)).toBe(1);
    expect(mocks.send).toHaveBeenCalledOnce(); expect(db.rows[0].attempt_count).toBe(1);
  });

  it("shares ownership with the immediate customer send during a scheduled retry", async () => {
    vi.stubEnv("RESEND_API_KEY", "test-key");
    const db = notificationTestDatabase([testNotification()]); mocks.admin.mockReturnValue(db.admin);
    await Promise.all([runOutboxBatch(), trySendApplicationConfirmation(db.admin, testEntityId)]);
    expect(mocks.send).toHaveBeenCalledOnce();
    expect(db.rows[0]).toMatchObject({ status: "sent", attempt_count: 1, locked_by: null });
  });

  it("leaves retry delays, terminal states and exhausted attempts untouched", async () => {
    const rows = [testNotification(1, { status: "sent" }), testNotification(2, { status: "cancelled" }), testNotification(3, { attempt_count: 8 }), testNotification(4, { next_attempt_at: "2026-11-29T13:00:00.000Z" })];
    const db = notificationTestDatabase(rows); mocks.admin.mockReturnValue(db.admin);
    expect(await runOutboxBatch()).toEqual({ processed: 0, failed: 0, cancelled: 0 });
    expect(db.rows).toEqual(rows); expect(mocks.send).not.toHaveBeenCalled();
  });

  it("continues after a retryable send error and sanitizes diagnostic content", async () => {
    const db = notificationTestDatabase([testNotification(1), testNotification(2)]); mocks.admin.mockReturnValue(db.admin);
    mocks.send.mockRejectedValueOnce(new Error("private provider contents"));
    expect(await runOutboxBatch()).toEqual({ processed: 2, failed: 1, cancelled: 0 });
    expect(db.rows[0]).toMatchObject({ status: "failed", attempt_count: 1, last_error: "notification_delivery_failed" });
    expect(db.rows[1].status).toBe("sent");
    expect(db.rpc).toHaveBeenCalledWith("finish_operation_run", expect.objectContaining({ p_status: "completed_with_errors", p_failed: 1 }));
  });

  it("cancels obsolete or revoked content without sending it or calling it sent", async () => {
    const db = notificationTestDatabase([testNotification()]); mocks.admin.mockReturnValue(db.admin);
    mocks.customer.mockRejectedValue(new Error("application_confirmation_not_eligible"));
    expect(await runOutboxBatch()).toEqual({ processed: 1, failed: 0, cancelled: 1 });
    expect(db.rows[0]).toMatchObject({ status: "cancelled", last_error: "application_confirmation_not_eligible", locked_by: null });
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it("retains a processing lease after uncertain status completion", async () => {
    const db = notificationTestDatabase([testNotification()], { completionError: true }); mocks.admin.mockReturnValue(db.admin);
    await expect(runOutboxBatch()).rejects.toThrow("notification_completion_failed");
    expect(db.rows[0]).toMatchObject({ status: "processing", attempt_count: 1 });
    expect(mocks.send).toHaveBeenCalledOnce();
  });

  it("rejects an unexpected historical row before any claim", async () => {
    const db = notificationTestDatabase([testNotification()], { foreignRead: [testNotification(2, { created_at: "2026-11-28T12:00:00.000Z" })] }); mocks.admin.mockReturnValue(db.admin);
    await expect(runOutboxBatch()).rejects.toThrow("outbox_invalid_batch"); expect(mocks.send).not.toHaveBeenCalled();
  });

  it("stops before claiming more work when the invocation budget is used", async () => {
    const db = notificationTestDatabase([testNotification(1), testNotification(2)]); mocks.admin.mockReturnValue(db.admin);
    mocks.send.mockImplementationOnce(async () => { vi.setSystemTime(Date.parse(testNow) + 231_000); });
    expect(await runOutboxBatch()).toEqual({ processed: 1, failed: 0, cancelled: 0 });
    expect(db.rows[1]).toMatchObject({ status: "pending", attempt_count: 0 });
  });

  it.each([{ deliveryEnabled: false }, { deliveryStartedAt: null }])("fails closed without activation and cutoff", async overrides => {
    mocks.config.mockReturnValue({ ...config, ...overrides });
    await expect(runOutboxBatch()).rejects.toThrow("outbox_delivery_disabled"); expect(mocks.admin).not.toHaveBeenCalled();
  });

  it("holds review mail before admin enables it without blocking ordinary notifications", async () => {
    const review = testNotification(1, { event_type: "application.sale_review_request", entity_type: "application", payload: { application_id: testEntityId }, idempotency_key: "application.sale_review_request:" + testEntityId });
    const normal = testNotification(2);
    const db = notificationTestDatabase([review, normal]);
    mocks.admin.mockReturnValue(db.admin);
    expect(await runOutboxBatch()).toEqual({ processed: 1, failed: 0, cancelled: 0 });
    expect(db.rows[0].status).toBe("pending");
    expect(db.rows[1].status).toBe("sent");
    expect(mocks.review).not.toHaveBeenCalled();
  });

  it("delivers a queued review mail once enabled and only with the verified renderer", async () => {
    vi.stubEnv("REVIEW_REQUESTS_ENABLED", "true");
    mocks.config.mockReturnValue({ ...config, reviewRequestsEnabled: true });
    const review = testNotification(1, { event_type: "application.sale_review_request", entity_type: "application", payload: { application_id: testEntityId }, idempotency_key: "application.sale_review_request:" + testEntityId });
    const db = notificationTestDatabase([review]);
    mocks.admin.mockReturnValue(db.admin);
    expect(await runOutboxBatch()).toEqual({ processed: 1, failed: 0, cancelled: 0 });
    expect(db.rows[0].status).toBe("sent");
    expect(mocks.review).toHaveBeenCalledOnce();
    expect(mocks.generic).not.toHaveBeenCalled();
    expect(mocks.send).toHaveBeenCalledWith("test-key", review.idempotency_key, expect.objectContaining({ to: [review.recipient] }));
  });

  it("uses the same customer design and exact recipient for recovery", async () => {
    const db = notificationTestDatabase([]);
    await deliverNotificationEmail(testNotification(), "test-key", "sender@example.test", db.admin);
    expect(mocks.customer).toHaveBeenCalledWith(db.admin, testEntityId, { full_name: "Test Verkoper" }, "seller@example.test");
    expect(mocks.send).toHaveBeenCalledWith("test-key", `application.received:${testEntityId}`, expect.objectContaining({ to: ["seller@example.test"], subject: "Test", html: "<p>Test</p>", text: "Test", reply_to: "info@thijskooptuwauto.nl" }));
  });

  it("refuses malformed customer scope before rendering or calling the provider", async () => {
    await expect(deliverNotificationEmail(testNotification(1, { idempotency_key: "wrong" }), "test-key", "sender@example.test", notificationTestDatabase([]).admin)).rejects.toThrow("application_confirmation_invalid");
    expect(mocks.customer).not.toHaveBeenCalled(); expect(mocks.send).not.toHaveBeenCalled();
  });

  it("waits for the provider slot before checking current private-content authorization", async () => {
    const calls: string[] = [];
    mocks.wait.mockImplementation(async () => { calls.push("wait"); });
    mocks.dealer.mockImplementation(async () => { calls.push("check"); return { subject: "Test", html: "Test" }; });
    mocks.send.mockImplementation(async () => { calls.push("send"); });
    await deliverNotificationEmail(testNotification(1, { event_type: "listing.published", entity_type: "listing" }), "test-key", "sender@example.test", notificationTestDatabase([]).admin);
    expect(calls).toEqual(["wait", "check", "send"]);
  });
});
