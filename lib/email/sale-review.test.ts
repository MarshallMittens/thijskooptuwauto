import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/config/app-url", () => ({ getAppUrl: () => "https://www.thijskooptuwauto.nl" }));
import { SALE_REVIEW_EVENT, enqueueSaleReviewRequest, getGoogleReviewUrl, loadSaleReviewEmail } from "./sale-review";

const applicationId = "10000000-0000-4000-8000-000000000001";
const contactId = "10000000-0000-4000-8000-000000000002";
const sale = { id: applicationId, status: "closed", sold_at: "2026-12-08T12:00:00.000Z", seller_contact_id: contactId };
const seller = { id: contactId, full_name: "Test Verkoper", email: "seller@example.test" };
const item = {
  event_type: SALE_REVIEW_EVENT, entity_type: "application", entity_id: applicationId,
  recipient: seller.email, payload: { application_id: applicationId },
  idempotency_key: SALE_REVIEW_EVENT + ":" + applicationId,
};

function database(application: unknown = sale, contact: unknown = seller) {
  const upsert = vi.fn().mockResolvedValue({ error: null });
  const from = vi.fn((table: string) => ({
    select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: table === "applications" ? application : contact, error: null }) }) }),
    upsert,
  }));
  return { admin: { from } as unknown as SupabaseClient, from, upsert };
}

describe("24-hour sale review email", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime("2026-12-08T12:00:00Z");
    vi.stubEnv("GOOGLE_REVIEW_URL", "https://g.page/r/example/review");
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.useRealTimers(); });

  it("schedules exactly 24h after the recorded sale with a stable idempotency key", async () => {
    const db = database();
    expect(await enqueueSaleReviewRequest(db.admin, applicationId)).toEqual({ dueAt: "2026-12-09T12:00:00.000Z" });
    expect(db.upsert).toHaveBeenCalledWith(expect.objectContaining({
      event_type: SALE_REVIEW_EVENT, entity_type: "application",
      idempotency_key: SALE_REVIEW_EVENT + ":" + applicationId,
      next_attempt_at: "2026-12-09T12:00:00.000Z", recipient: seller.email,
    }), { onConflict: "idempotency_key", ignoreDuplicates: true });
  });

  it("does not render a customer email before the 24-hour deadline", async () => {
    const db = database();
    vi.setSystemTime("2026-12-09T11:59:59Z");
    await expect(loadSaleReviewEmail(db.admin, item)).rejects.toThrow("sale_review_not_due");
    vi.setSystemTime("2026-12-09T12:00:00Z");
    const email = await loadSaleReviewEmail(db.admin, item);
    expect(email.text).toContain("Test Verkoper");
    expect(email.text).toContain("https://g.page/r/example/review");
  });

  it("refuses other recipients or a sale that has not been recorded", async () => {
    vi.setSystemTime("2026-12-09T12:00:00Z");
    await expect(loadSaleReviewEmail(database().admin, { ...item, recipient: "other@example.test" }))
      .rejects.toThrow("sale_review_not_eligible");
    await expect(enqueueSaleReviewRequest(database({ ...sale, sold_at: null }).admin, applicationId))
      .rejects.toThrow("sale_review_not_eligible");
  });

  it("requires a real HTTPS Google review link, never a made-up URL", () => {
    expect(getGoogleReviewUrl()).toBe("https://g.page/r/example/review");
    vi.stubEnv("GOOGLE_REVIEW_URL", "http://example.test/ratings");
    expect(() => getGoogleReviewUrl()).toThrow("sale_review_not_configured");
    vi.stubEnv("GOOGLE_REVIEW_URL", "");
    expect(() => getGoogleReviewUrl()).toThrow("sale_review_not_configured");
  });

  it("rejects malformed notification identity before reading customer data", async () => {
    const db = database();
    await expect(loadSaleReviewEmail(db.admin, { ...item, idempotency_key: "wrong" }))
      .rejects.toThrow("sale_review_invalid");
    expect(db.from).not.toHaveBeenCalled();
  });
});
