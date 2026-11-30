import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ requireAdmin: vi.fn(), createClient: vi.fn(), from: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/dal", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));
import { loadAdminBidContacts } from "./admin-bid-contacts";
const bidId = "10000000-0000-4000-8000-000000000001";
const companyId = "20000000-0000-4000-8000-000000000001";
function query(data: unknown, error: unknown = null) {
  return { select: vi.fn().mockReturnThis(), in: vi.fn().mockResolvedValue({ data, error }) };
}
describe("staff-only bid contact summaries", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.requireAdmin.mockResolvedValue({ isStaff: true });
    mocks.createClient.mockResolvedValue({ from: mocks.from });
  });
  it("denies nonstaff before any client or contact read", async () => {
    mocks.requireAdmin.mockRejectedValue(new Error("staff_required"));
    await expect(loadAdminBidContacts([bidId])).rejects.toThrow("staff_required");
    expect(mocks.createClient).not.toHaveBeenCalled();
  });
  it("does not read all contacts for an empty selection", async () => {
    expect((await loadAdminBidContacts([])).byBid.size).toBe(0);
    expect(mocks.createClient).not.toHaveBeenCalled();
  });
  it("joins only requested bids to company contacts without losing the recorded amount", async () => {
    const bids = query([{ id: bidId, company_id: companyId, amount_cents: 320000 }]);
    const companies = query([{ id: companyId, legal_name: "Test BV", trade_name: "Test garage", email: "dealer@example.test", phone: "0612345678", status: "approved" }]);
    mocks.from.mockImplementation(table => table === "bids" ? bids : companies);
    const result = await loadAdminBidContacts([bidId, bidId]);
    expect(result.ok).toBe(true);
    expect(bids.in).toHaveBeenCalledWith("id", [bidId]);
    expect(companies.in).toHaveBeenCalledWith("id", [companyId]);
    expect(result.byBid.get(bidId)).toEqual({ companyName: "Test garage", amountCents: 320000, email: "dealer@example.test", phone: "0612345678", companyStatus: "approved" });
  });
  it("fails safely if the bid or company read is denied", async () => {
    mocks.from.mockReturnValue(query(null, { message: "denied" }));
    expect((await loadAdminBidContacts([bidId])).ok).toBe(false);
  });
});
