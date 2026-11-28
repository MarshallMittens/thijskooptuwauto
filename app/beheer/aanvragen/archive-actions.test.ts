import { beforeEach, describe, expect, it, vi } from "vitest";
import { ARCHIVE_WITHOUT_COMMENT } from "@/lib/applications/archive";

const mocks = vi.hoisted(() => ({
  requireAdminRole: vi.fn(), createClient: vi.fn(), rpc: vi.fn(), revalidatePath: vi.fn(),
}));
vi.mock("@/lib/auth/dal", () => ({ requireAdminRole: mocks.requireAdminRole }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));

import { archiveApplicationAction } from "./archive-actions";

const applicationId = "10000000-0000-0000-0000-000000000001";

describe("archive action with an optional comment", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.requireAdminRole.mockResolvedValue({ staffRole: "admin" });
    mocks.createClient.mockResolvedValue({ rpc: mocks.rpc });
    mocks.rpc.mockResolvedValue({ error: null });
  });

  it("archives with no typed comment and keeps an explicit audit note", async () => {
    const result = await archiveApplicationAction({ applicationId, reason: "" });
    expect(result.ok).toBe(true);
    expect(mocks.requireAdminRole).toHaveBeenCalledOnce();
    expect(mocks.rpc).toHaveBeenCalledWith("admin_archive_application", {
      p_application_id: applicationId, p_reason: ARCHIVE_WITHOUT_COMMENT,
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith("/beheer/aanvragen");
  });

  it("denies an unauthorized caller before reading or mutating application data", async () => {
    mocks.requireAdminRole.mockRejectedValue(new Error("admin_required"));
    await expect(archiveApplicationAction({ applicationId, reason: "" })).rejects.toThrow("admin_required");
    expect(mocks.createClient).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("preserves the active follow-up blocker when no comment was entered", async () => {
    mocks.rpc.mockResolvedValue({ error: { message: "archive_followup_active" } });
    const result = await archiveApplicationAction({ applicationId });
    expect(result.ok).toBe(false);
    expect(result.message).toContain("Rond dit eerst af");
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it("does not call the database with malformed identifiers or overlong comments", async () => {
    expect((await archiveApplicationAction({ applicationId: "invalid", reason: "" })).ok).toBe(false);
    expect((await archiveApplicationAction({ applicationId, reason: "x".repeat(501) })).ok).toBe(false);
    expect(mocks.createClient).not.toHaveBeenCalled();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});
