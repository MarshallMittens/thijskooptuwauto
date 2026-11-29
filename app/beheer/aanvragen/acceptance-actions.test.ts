import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  requireAdmin: vi.fn(), createClient: vi.fn(), rpc: vi.fn(), after: vi.fn(), revalidatePath: vi.fn(), send: vi.fn(),
  callbacks: [] as Array<() => Promise<void>>, events: [] as string[],
}));
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("next/server", () => ({ after: mocks.after }));
vi.mock("@/lib/auth/dal", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));
vi.mock("@/lib/email/dealer-listing", () => ({ trySendDealerListingNotifications: mocks.send }));

import { approveAndPublishApplicationAction } from "./acceptance-actions";

const applicationId = "10000000-0000-4000-8000-000000000001";
const listingId = "20000000-0000-4000-8000-000000000001";

describe("approval schedules dealer mail only after committed publication", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.callbacks.length = 0;
    mocks.events.length = 0;
    mocks.requireAdmin.mockImplementation(async () => { mocks.events.push("auth"); return { isStaff: true }; });
    mocks.createClient.mockImplementation(async () => { mocks.events.push("client"); return { rpc: mocks.rpc }; });
    mocks.rpc.mockImplementation(async () => { mocks.events.push("publish"); return { data: { listing_id: listingId, created: true }, error: null }; });
    mocks.after.mockImplementation((callback: () => Promise<void>) => { mocks.events.push("after"); mocks.callbacks.push(callback); });
    mocks.send.mockResolvedValue({ sent: 1, failed: 0 });
  });

  it("checks authorization before input handling or any database and mail access", async () => {
    mocks.requireAdmin.mockRejectedValue(new Error("staff_required"));
    await expect(approveAndPublishApplicationAction({ applicationId: "invalid" })).rejects.toThrow("staff_required");
    expect(mocks.createClient).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.after).not.toHaveBeenCalled();
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it("rejects invalid application input without creating a client or scheduling mail", async () => {
    expect(await approveAndPublishApplicationAction({ applicationId: "invalid" })).toMatchObject({ ok: false });
    expect(mocks.requireAdmin).toHaveBeenCalledOnce();
    expect(mocks.createClient).not.toHaveBeenCalled();
    expect(mocks.after).not.toHaveBeenCalled();
  });

  it("does not schedule mail when approval or publication is rejected", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { message: "application_incomplete" } });
    const result = await approveAndPublishApplicationAction({ applicationId });
    expect(result).toMatchObject({ ok: false });
    expect(mocks.rpc).toHaveBeenCalledWith("admin_approve_and_publish_application", { p_application_id: applicationId });
    expect(mocks.after).not.toHaveBeenCalled();
    expect(mocks.send).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("does not schedule a second notification when approval is repeated", async () => {
    mocks.rpc.mockResolvedValue({ data: { listing_id: listingId, created: false }, error: null });
    expect(await approveAndPublishApplicationAction({ applicationId })).toMatchObject({ ok: true });
    expect(mocks.after).not.toHaveBeenCalled();
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it.each([
    { listing_id: "invalid", created: true },
    { listing_id: listingId },
    null,
  ])("does not invent a listing destination from an invalid publication result: %j", async data => {
    mocks.rpc.mockResolvedValue({ data, error: null });
    expect(await approveAndPublishApplicationAction({ applicationId })).toMatchObject({ ok: true });
    expect(mocks.after).not.toHaveBeenCalled();
    expect(mocks.send).not.toHaveBeenCalled();
  });

  it("waits for successful publication, then schedules delivery for its returned listing ID", async () => {
    let commit!: (value: { data: { listing_id: string; created: boolean }; error: null }) => void;
    const publication = new Promise<{ data: { listing_id: string; created: boolean }; error: null }>(resolve => { commit = resolve; });
    mocks.rpc.mockImplementation(() => { mocks.events.push("publish"); return publication; });
    const action = approveAndPublishApplicationAction({ applicationId });
    await vi.waitFor(() => expect(mocks.rpc).toHaveBeenCalledOnce());
    expect(mocks.after).not.toHaveBeenCalled();
    expect(mocks.send).not.toHaveBeenCalled();
    mocks.events.push("committed");
    commit({ data: { listing_id: listingId, created: true }, error: null });
    expect(await action).toMatchObject({ ok: true });
    expect(mocks.events).toEqual(["auth", "client", "publish", "committed", "after"]);
    expect(mocks.after).toHaveBeenCalledOnce();
    expect(mocks.send).not.toHaveBeenCalled();
    await mocks.callbacks[0]();
    expect(mocks.send).toHaveBeenCalledExactlyOnceWith(listingId);
  });

  it("keeps the successful approval when background mail delivery fails", async () => {
    mocks.send.mockRejectedValue(new Error("resend_status_403"));
    const result = await approveAndPublishApplicationAction({ applicationId });
    expect(result).toMatchObject({ ok: true });
    await expect(mocks.callbacks[0]()).resolves.toBeUndefined();
    expect(result).toMatchObject({ ok: true });
    expect(mocks.rpc).toHaveBeenCalledOnce();
    expect(mocks.send).toHaveBeenCalledExactlyOnceWith(listingId);
  });
});
