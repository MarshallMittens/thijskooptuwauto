import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ requireAdminRole: vi.fn(), createClient: vi.fn(), createAdminClient: vi.fn(), enqueue: vi.fn(), rpc: vi.fn(), revalidatePath: vi.fn() }));
vi.mock("@/lib/auth/dal", () => ({ requireAdminRole: mocks.requireAdminRole }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: mocks.createAdminClient }));
vi.mock("@/lib/email/sale-review", () => ({ enqueueSaleReviewRequest: mocks.enqueue }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
import { markApplicationSoldAction } from "./sold-actions";

const applicationId = "10000000-0000-0000-0000-000000000001";

describe("sold status action", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.requireAdminRole.mockResolvedValue({ staffRole: "admin" });
    mocks.createClient.mockResolvedValue({ rpc: mocks.rpc });
    mocks.createAdminClient.mockReturnValue({});
    mocks.enqueue.mockResolvedValue({ dueAt: "2026-12-09T12:00:00.000Z" });
    mocks.rpc.mockResolvedValue({ error: null });
  });

  it("requires admin authorization before any database access", async () => {
    mocks.requireAdminRole.mockRejectedValue(new Error("admin_required"));
    await expect(markApplicationSoldAction({ applicationId, confirmed: true })).rejects.toThrow("admin_required");
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it("requires a valid identifier and an explicit sale confirmation", async () => {
    for (const input of [{ applicationId }, { applicationId, confirmed: false }, { applicationId: "invalid", confirmed: true }]) {
      expect((await markApplicationSoldAction(input)).ok).toBe(false);
    }
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("refreshes the overview and dealer availability only after a successful sale", async () => {
    expect((await markApplicationSoldAction({ applicationId, confirmed: true })).ok).toBe(true);
    expect(mocks.rpc).toHaveBeenCalledWith("admin_mark_application_sold", { p_application_id: applicationId });
    expect(mocks.enqueue).toHaveBeenCalledWith({}, applicationId);
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/beheer/aanvragen");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/dealer/aanbod", "layout");
  });

  it("preserves the successful sale and surfaces a safe retry when review scheduling fails", async () => {
    mocks.enqueue.mockRejectedValue(new Error("private provider details"));
    const result = await markApplicationSoldAction({ applicationId, confirmed: true });
    expect(result).toMatchObject({ ok: true, reviewScheduled: false });
    expect(result.message).not.toContain("private provider");
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/beheer/aanvragen");
  });

  it.each(["sale_followup_active", "sale_agreement_required", "sale_disputed", "application_archived"])("preserves the database guard for %s", async (message) => {
    mocks.rpc.mockResolvedValue({ error: { message } });
    const result = await markApplicationSoldAction({ applicationId, confirmed: true });
    expect(result.ok).toBe(false);
    expect(result.message).not.toContain("Probeer het opnieuw");
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });
});
