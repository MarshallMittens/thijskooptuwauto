import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const emailId = "30000000-0000-4000-8000-000000000001";

describe("Resend transport", () => {
  beforeEach(() => { vi.resetModules(); vi.useFakeTimers(); vi.setSystemTime("2026-11-29T12:00:00Z"); });
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

  it("preserves the durable idempotency key and confirms provider acceptance", async () => {
    const request = vi.fn().mockResolvedValue(Response.json({ id: emailId }));
    vi.stubGlobal("fetch", request);
    const { sendResendEmail } = await import("./resend");
    expect(await sendResendEmail("test-key", "durable-key", { to: ["seller@example.test"], html: "<p>Test</p>" })).toBe(emailId);
    expect(request).toHaveBeenCalledWith("https://api.resend.com/emails", expect.objectContaining({ method: "POST", headers: expect.objectContaining({ "Idempotency-Key": "durable-key", "User-Agent": "Thijskooptuwauto/1.0" }), signal: expect.any(AbortSignal) }));
  });

  it("paces simultaneous calls to avoid a burst over two requests per second", async () => {
    const request = vi.fn().mockImplementation(() => Promise.resolve(Response.json({ id: emailId })));
    vi.stubGlobal("fetch", request);
    const { sendResendEmail, waitForResendSlot } = await import("./resend");
    const pending = [1, 2, 3].map(async index => { await waitForResendSlot(); await sendResendEmail("test-key", `key-${index}`, {}); });
    await vi.advanceTimersByTimeAsync(0);
    expect(request).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(549);
    expect(request).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(request).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(550);
    expect(request).toHaveBeenCalledTimes(3);
    await Promise.all(pending);
  });

  it("keeps rate limit errors retryable without persisting provider response data", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("private provider diagnostic", { status: 429 })));
    const { sendResendEmail } = await import("./resend");
    await expect(sendResendEmail("test-key", "key", {})).rejects.toThrow(/^resend_status_429$/);
  });

  it.each([{}, { id: "invalid" }])("rejects a 2xx response without a valid accepted email ID", async body => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(body)));
    const { sendResendEmail } = await import("./resend");
    await expect(sendResendEmail("test-key", "key", {})).rejects.toThrow(/^resend_invalid_response$/);
  });

  it.each(["TimeoutError", "AbortError", "TypeError"])("turns %s into a fixed private error code", async name => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(Object.assign(new Error("private network diagnostic"), { name })));
    const { sendResendEmail } = await import("./resend");
    await expect(sendResendEmail("test-key", "key", {})).rejects.toThrow(name === "TypeError" ? /^resend_unavailable$/ : /^resend_timeout$/);
  });
});
