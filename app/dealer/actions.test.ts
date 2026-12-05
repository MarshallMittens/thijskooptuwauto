import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ requireDealer: vi.fn(), createClient: vi.fn(), rpc: vi.fn(), revalidatePath: vi.fn(), after: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("next/server", () => ({ after: mocks.after }));
vi.mock("@/lib/auth/dal", () => ({ requireDealer: mocks.requireDealer }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn() }));
vi.mock("@/lib/email/bid-confirmation", () => ({ trySendBidConfirmation: vi.fn() }));
vi.mock("@/lib/email/urgent-auction-notifications", () => ({ trySendUrgentOutbidForRound: vi.fn() }));
import { placeBidAction, setProxyBidAction } from "./actions";

const input = {
  listingId: "40000000-0000-4000-8000-000000000001",
  roundId: "40000000-0000-4000-8000-000000000002",
  idempotencyKey: "40000000-0000-4000-8000-000000000003",
  amount: "9000",
};
const revisionId = "40000000-0000-4000-8000-000000000004";

describe("biedingen vóór en na de databasemigratie", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.createClient.mockResolvedValue({ rpc: mocks.rpc });
    mocks.rpc.mockResolvedValue({ data: { bid_id: input.idempotencyKey, created: false }, error: null });
  });
  it("behoudt handmatig bieden op de huidige database", async () => {
    expect((await placeBidAction(input)).ok).toBe(true);
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("place_bid", { p_bid_round_id: input.roundId, p_amount_cents: 900000, p_idempotency_key: input.idempotencyKey });
  });
  it("gebruikt de expliciete revisie zodra die beschikbaar is", async () => {
    expect((await placeBidAction({ ...input, revisionId })).ok).toBe(true);
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("place_bid_for_revision", { p_bid_round_id: input.roundId, p_amount_cents: 900000, p_idempotency_key: input.idempotencyKey, p_revision_id: revisionId });
  });
  it("behoudt automatisch bieden op de huidige database", async () => {
    expect((await setProxyBidAction(input)).ok).toBe(true);
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("set_proxy_bid", { p_bid_round_id: input.roundId, p_maximum_cents: 900000 });
  });
  it("stuurt de nieuwe revisie mee voor automatisch bieden", async () => {
    expect((await setProxyBidAction({ ...input, revisionId })).ok).toBe(true);
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith("set_proxy_bid_for_revision", { p_bid_round_id: input.roundId, p_maximum_cents: 900000, p_revision_id: revisionId });
  });
  it("valt niet terug op de oude biedfunctie bij een gewijzigde revisie", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { code: "P0001", message: "stale_vehicle_revision" } });
    expect((await placeBidAction({ ...input, revisionId })).ok).toBe(false);
    expect(mocks.rpc).toHaveBeenCalledOnce();
  });
});
