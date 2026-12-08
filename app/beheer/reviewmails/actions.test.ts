import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ authorize: vi.fn(), reviewUrl: vi.fn(), send: vi.fn(), wait: vi.fn() }));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/dal", () => ({ requireAdminRole: mocks.authorize }));
vi.mock("@/lib/config/app-url", () => ({ getAppUrl: () => "https://www.thijskooptuwauto.nl" }));
vi.mock("@/lib/email/sender", () => ({ getEmailSender: () => "Thijskooptuwauto <info@thijskooptuwauto.nl>" }));
vi.mock("@/lib/email/sale-review", () => ({ getGoogleReviewUrl: mocks.reviewUrl }));
vi.mock("@/lib/email/resend", () => ({ sendResendEmail: mocks.send, waitForResendSlot: mocks.wait }));
import { sendSaleReviewTestAction } from "./actions";

describe("admin-only review email proof send", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubEnv("RESEND_API_KEY", "test-key");
    mocks.authorize.mockResolvedValue({ staffRole: "admin" });
    mocks.reviewUrl.mockReturnValue("https://g.page/r/example/review");
    mocks.wait.mockResolvedValue(undefined);
    mocks.send.mockResolvedValue("30000000-0000-4000-8000-000000000001");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("only sends after administrator authorization", async () => {
    mocks.authorize.mockRejectedValue(new Error("admin_required"));
    await expect(sendSaleReviewTestAction({ recipient: "owner@example.test" })).rejects.toThrow("admin_required");
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it("rejects malformed or missing recipient and unconfigured review link", async () => {
    expect((await sendSaleReviewTestAction({ recipient: "not-an-email" })).ok).toBe(false);
    mocks.reviewUrl.mockImplementation(() => { throw new Error("sale_review_not_configured"); });
    expect((await sendSaleReviewTestAction({ recipient: "owner@example.test" })).ok).toBe(false);
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it("sends a single clearly labelled test without changing sales or the queue", async () => {
    const result = await sendSaleReviewTestAction({ recipient: "owner@example.test" });
    expect(result.ok).toBe(true);
    expect(mocks.send).toHaveBeenCalledOnce();
    expect(mocks.send).toHaveBeenCalledWith(
      "test-key", expect.stringMatching(/^sale-review-test:/),
      expect.objectContaining({ to: ["owner@example.test"], subject: expect.stringContaining("[PROEF]"), reply_to: "info@thijskooptuwauto.nl" })
    );
  });
});
