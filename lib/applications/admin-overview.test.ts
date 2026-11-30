import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ requireAdmin: vi.fn(), createClient: vi.fn(), from: vi.fn(), rpc: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/dal", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));
import { loadAdminApplicationWorkflow } from "./admin-overview";

const applicationId = "10000000-0000-0000-0000-000000000001";
const otherApplicationId = "10000000-0000-0000-0000-000000000002";
const listingId = "20000000-0000-0000-0000-000000000001";
const oldListingId = "20000000-0000-0000-0000-000000000002";
const bidId = "30000000-0000-0000-0000-000000000001";
type Result = { data: unknown; error: { message: string } | null };

function query(result: Result) {
  const builder = {
    select: vi.fn().mockReturnThis(), in: vi.fn().mockReturnThis(), order: vi.fn().mockReturnThis(),
    then: (resolve: (value: Result) => unknown) => Promise.resolve(result).then(resolve),
  };
  return builder;
}

describe("protected application workflow summaries", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.requireAdmin.mockResolvedValue({ isStaff: true });
    mocks.createClient.mockResolvedValue({ from: mocks.from, rpc: mocks.rpc });
    mocks.rpc.mockResolvedValue({ data: [], error: null });
  });

  it("denies a non-staff caller before querying workflow tables", async () => {
    mocks.requireAdmin.mockRejectedValue(new Error("staff_required"));
    await expect(loadAdminApplicationWorkflow([applicationId])).rejects.toThrow("staff_required");
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it("does not issue unbounded queries when the visible overview is empty", async () => {
    expect((await loadAdminApplicationWorkflow([])).ok).toBe(true);
    expect(mocks.requireAdmin).toHaveBeenCalledOnce();
    expect(mocks.createClient).not.toHaveBeenCalled();
  });

  it("uses the latest listing and round instead of an older failed auction", async () => {
    const listings = query({ data: [
      { id: oldListingId, application_id: applicationId, status: "withdrawn" },
      { id: listingId, application_id: applicationId, status: "published" },
    ], error: null });
    const deals = query({ data: [{ application_id: otherApplicationId, status: "completed", selected_bid_id: bidId }], error: null });
    const rounds = query({ data: [
      { listing_id: listingId, status: "cancelled", starts_at: "2026-11-28T12:00:00Z", ends_at: "2026-11-29T12:00:00Z", highest_bid_id: null, outcome_status: "cancelled" },
      { listing_id: listingId, status: "active", starts_at: "2026-11-28T11:00:00+00:00", ends_at: "2026-11-29T11:00:00+00:00", highest_bid_id: null, outcome_status: "pending" },
      { listing_id: listingId, status: "closed", starts_at: "2026-11-26T11:00:00Z", ends_at: "2026-11-27T11:00:00Z", highest_bid_id: bidId, outcome_status: "closed_with_winner" },
    ], error: null });
    mocks.from.mockImplementation((table: string) => ({ listings, deal_cases: deals, bid_rounds: rounds })[table as "listings"]);
    const result = await loadAdminApplicationWorkflow([applicationId, otherApplicationId]);
    expect(result.ok).toBe(true);
    expect(result.byApplication.get(applicationId)).toMatchObject({ listingStatus: "published", roundStatus: "active", hasBids: false });
    expect(result.byApplication.get(otherApplicationId)).toMatchObject({ listingStatus: null, dealStatus: "completed", selectedBidId: bidId });
    expect(rounds.in).toHaveBeenCalledWith("listing_id", [listingId]);
    expect(rounds.order).toHaveBeenCalledWith("created_at", { ascending: false });
  });

  it("uses the same active auction as the dedicated staff page even when historical table data has no matching published row", async () => {
    mocks.rpc.mockResolvedValue({ data: [{ applicationId, listingId, roundId: bidId, startsAt: "2026-11-28T11:00:00Z", endsAt: "2026-11-29T11:00:00Z", bidCount: 1 }], error: null });
    mocks.from.mockImplementation(() => query({ data: [], error: null }));
    const result = await loadAdminApplicationWorkflow([applicationId]);
    expect(mocks.rpc).toHaveBeenCalledWith("list_admin_active_auctions");
    expect(result.ok).toBe(true);
    expect(result.byApplication.get(applicationId)).toMatchObject({ listingStatus: "published", roundStatus: "active", confirmedActive: true, hasBids: true });
  });

  it("does not silently hide active auctions when the authoritative RPC fails", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { message: "read_failed" } });
    mocks.from.mockImplementation(() => query({ data: [], error: null }));
    expect((await loadAdminApplicationWorkflow([applicationId])).ok).toBe(false);
  });

  it("does not invent new-arrival categories when a protected read fails", async () => {
    mocks.from.mockImplementation(() => query({ data: null, error: { message: "read_failed" } }));
    const result = await loadAdminApplicationWorkflow([applicationId]);
    expect(result.ok).toBe(false);
    expect(result.byApplication.size).toBe(0);
  });

  it("refuses malformed round metadata rather than silently misclassifying it", async () => {
    mocks.from.mockImplementation((table: string) => query({ data: table === "listings" ? [{ id: listingId, application_id: applicationId, status: "published" }] : table === "bid_rounds" ? [{ listing_id: listingId, status: "active", starts_at: "invalid" }] : [], error: null }));
    const result = await loadAdminApplicationWorkflow([applicationId]);
    expect(result.ok).toBe(false);
    expect(result.byApplication.size).toBe(0);
  });
});
