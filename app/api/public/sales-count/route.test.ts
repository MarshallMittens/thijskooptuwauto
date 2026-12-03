import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ createAdminClient: vi.fn(), from: vi.fn(), select: vi.fn(), gt: vi.fn(), lte: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: mocks.createAdminClient }));
import { GET } from "./route";
import { SALES_BASELINE_AT } from "@/lib/public/sales-counter";

describe("public three-day sales aggregate", () => {
  beforeEach(() => {
    vi.resetAllMocks(); vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-08T10:28:00.000Z"));
    mocks.createAdminClient.mockReturnValue({ from: mocks.from });
    mocks.from.mockReturnValue({ select: mocks.select });
    mocks.select.mockReturnValue({ gt: mocks.gt });
    mocks.gt.mockReturnValue({ lte: mocks.lte });
    mocks.lte.mockResolvedValue({ count: 6, error: null, data: [{ id: "PRIVATE" }] });
  });
  afterEach(() => vi.useRealTimers());

  it("returns only an aggregate and counts explicit sold_at markers after the baseline and through the three-day boundary", async () => {
    const response = await GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ total: 4299, asOf: "2026-12-05T23:00:00.000Z" });
    expect(mocks.from).toHaveBeenCalledWith("applications");
    expect(mocks.select).toHaveBeenCalledWith("id", { count: "exact", head: true });
    expect(mocks.gt).toHaveBeenCalledWith("sold_at", SALES_BASELINE_AT);
    expect(mocks.lte).toHaveBeenCalledWith("sold_at", "2026-12-05T23:00:00.000Z");
    expect(response.headers.get("cache-control")).toContain("s-maxage=300");
  });
  it("does not read the database before the first completed three-day period", async () => {
    vi.setSystemTime(new Date("2026-12-05T22:59:59.999Z"));
    expect(await (await GET()).json()).toEqual({ total: 4292, asOf: SALES_BASELINE_AT });
    expect(mocks.createAdminClient).not.toHaveBeenCalled();
  });
  it("adds only scheduled growth when there are no additional confirmed sales", async () => {
    mocks.lte.mockResolvedValue({ count: 0, error: null });
    expect((await (await GET()).json()).total).toBe(4293);
  });
  it.each([{ count: null, error: null }, { count: 7, error: { message: "private details" } }, { count: -1, error: null }])("fails closed on unavailable or invalid data", async result => {
    mocks.lte.mockResolvedValue(result);
    const response = await GET();
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "sales_count_unavailable" });
    expect(response.headers.get("cache-control")).toBe("no-store");
  });
});
