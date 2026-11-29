import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ deliver: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/operations/outbox", () => ({ deliverNotificationEmail: mocks.deliver }));

import { trySendApplicationConfirmation } from "./application-confirmation";
import { trySendBidConfirmation } from "./bid-confirmation";
import { notificationTestDatabase, testEntityId, testNotification, testNow } from "./notification-test-database";

describe("immediate customer and bid mail share the recovery lease", () => {
  beforeEach(() => { vi.resetAllMocks(); vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(testNow); vi.stubEnv("RESEND_API_KEY", "test-key"); mocks.deliver.mockResolvedValue(undefined); });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); });

  it("allows only one provider request for concurrent submissions", async () => {
    const db = notificationTestDatabase([testNotification()]);
    const result = await Promise.all([trySendApplicationConfirmation(db.admin, testEntityId), trySendApplicationConfirmation(db.admin, testEntityId)]);
    expect(result.filter(item => item.sent)).toHaveLength(1);
    expect(mocks.deliver).toHaveBeenCalledOnce();
    expect(mocks.deliver.mock.calls[0][0]).toMatchObject({ idempotency_key: `application.received:${testEntityId}`, attempt_count: 1, status: "processing" });
    expect(db.rows[0]).toMatchObject({ status: "sent", attempt_count: 1, locked_by: null });
  });

  it.each(["sent", "cancelled", "processing"])("does not resend a %s message", async status => {
    const db = notificationTestDatabase([testNotification(1, { status })]);
    const result = await trySendApplicationConfirmation(db.admin, testEntityId);
    expect(result.sent).toBe(status === "sent");
    expect(mocks.deliver).not.toHaveBeenCalled();
    expect(db.rpc).not.toHaveBeenCalled();
  });

  it.each([{ next_attempt_at: "2026-11-29T13:00:00.000Z" }, { attempt_count: 8 }])("respects retry delay and attempt limit", async overrides => {
    const db = notificationTestDatabase([testNotification(1, { status: "failed", ...overrides })]);
    expect((await trySendApplicationConfirmation(db.admin, testEntityId)).sent).toBe(false);
    expect(mocks.deliver).not.toHaveBeenCalled();
  });

  it("honors cancellation winning between the read and claim", async () => {
    const db = notificationTestDatabase([testNotification()], { beforeClaim: rows => { rows[0].status = "cancelled"; } });
    expect((await trySendApplicationConfirmation(db.admin, testEntityId)).sent).toBe(false);
    expect(mocks.deliver).not.toHaveBeenCalled();
    expect(db.rows[0].status).toBe("cancelled");
  });

  it("records only a fixed retryable error after a network failure", async () => {
    const db = notificationTestDatabase([testNotification()]);
    mocks.deliver.mockRejectedValue(new Error("private provider response with credentials"));
    expect(await trySendApplicationConfirmation(db.admin, testEntityId)).toEqual({ sent: false, reason: "send_failed" });
    expect(db.rows[0]).toMatchObject({ status: "failed", attempt_count: 1, last_error: "notification_delivery_failed" });
  });

  it("cancels an invalid current recipient without falsely recording a send", async () => {
    const db = notificationTestDatabase([testNotification()]);
    mocks.deliver.mockRejectedValue(new Error("application_confirmation_not_eligible"));
    expect((await trySendApplicationConfirmation(db.admin, testEntityId)).sent).toBe(false);
    expect(db.rows[0]).toMatchObject({ status: "cancelled", attempt_count: 1, locked_by: null, last_error: "application_confirmation_not_eligible" });
    expect(db.rpc).not.toHaveBeenCalled();
  });

  it("does not turn accepted application storage into an error if status persistence fails", async () => {
    const db = notificationTestDatabase([testNotification()], { completionError: true });
    expect(await trySendApplicationConfirmation(db.admin, testEntityId)).toEqual({ sent: false, reason: "outbox_unavailable" });
    expect(db.rows[0]).toMatchObject({ status: "processing", attempt_count: 1 });
  });

  it("uses the same queue content/idempotency key for a bid, and never sends it twice", async () => {
    const db = notificationTestDatabase([testNotification(1, { event_type: "bid.placed", entity_type: "bid", idempotency_key: `bid.placed:${testEntityId}` })]);
    expect(await trySendBidConfirmation(db.admin, testEntityId)).toEqual({ sent: true });
    expect(await trySendBidConfirmation(db.admin, testEntityId)).toEqual({ sent: true });
    expect(mocks.deliver).toHaveBeenCalledOnce();
    expect(mocks.deliver.mock.calls[0][0]).toMatchObject({ event_type: "bid.placed", idempotency_key: `bid.placed:${testEntityId}` });
  });

  it.each([{ idempotency_key: "different" }, { entity_id: "20000000-0000-4000-8000-000000000001" }, { entity_type: "bid" }, { event_type: "bid.placed" }])("rejects a row outside the exact scope", async overrides => {
    const db = notificationTestDatabase([testNotification()], { foreignRead: [testNotification(1, overrides)] });
    expect((await trySendApplicationConfirmation(db.admin, testEntityId)).sent).toBe(false);
    expect(mocks.deliver).not.toHaveBeenCalled();
  });

  it("does not query or send without a key or valid entity", async () => {
    const db = notificationTestDatabase([testNotification()]);
    vi.stubEnv("RESEND_API_KEY", undefined);
    expect((await trySendApplicationConfirmation(db.admin, testEntityId)).sent).toBe(false);
    vi.stubEnv("RESEND_API_KEY", "test-key");
    expect((await trySendApplicationConfirmation(db.admin, "bad-id")).sent).toBe(false);
    expect(db.from).not.toHaveBeenCalled();
  });
});
