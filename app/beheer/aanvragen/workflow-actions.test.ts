import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ requireAdmin: vi.fn(), createClient: vi.fn(), rpc: vi.fn(), revalidatePath: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock("@/lib/auth/dal", () => ({ requireAdmin: mocks.requireAdmin }));
vi.mock("@/lib/supabase/server", () => ({ createClient: mocks.createClient }));
import { recordMaterialChangeAction } from "./workflow-actions";

const input = {
  applicationId: "40000000-0000-4000-8000-000000000001",
  expectedRevisionId: "40000000-0000-4000-8000-000000000002",
  mileageKm: 86000, damageDescription: "Kras", technicalIssues: "", maintenanceDescription: "",
  keyCount: 2, remarks: "", reason: "Telefonisch bevestigd door verkoper",
};
const missing = { data: null, error: { code: "PGRST202", message: "RPC missing" } };

describe("gefaseerde uitrol van live wijzigingen", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.createClient.mockResolvedValue({ rpc: mocks.rpc });
  });
  it("annuleert nooit een bestaande publicatie als de nieuwe RPC nog ontbreekt", async () => {
    mocks.rpc.mockResolvedValue(missing);
    const result = await recordMaterialChangeAction(input);
    expect(result.ok).toBe(false);
    expect(result.message).toContain("veiling loopt door");
    expect(mocks.rpc).toHaveBeenCalledOnce();
    expect(mocks.rpc.mock.calls[0][0]).toBe("admin_record_live_vehicle_change");
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });
  it("houdt bewerken vóór publicatie beschikbaar op de oude database", async () => {
    mocks.rpc.mockResolvedValueOnce(missing).mockResolvedValueOnce({ data: { requires_republication: false }, error: null });
    expect((await recordMaterialChangeAction({ ...input, expectedRevisionId: null })).ok).toBe(true);
    expect(mocks.rpc.mock.calls.map(call => call[0])).toEqual(["admin_record_live_vehicle_change", "admin_record_material_change"]);
    expect(mocks.rpc.mock.calls[1][1].p_expected_revision_id).toBeNull();
  });
  it("valt nooit terug na een echte fout in de nieuwe RPC", async () => {
    mocks.rpc.mockResolvedValue({ data: null, error: { code: "P0001", message: "stale_vehicle_revision" } });
    expect((await recordMaterialChangeAction({ ...input, expectedRevisionId: null })).ok).toBe(false);
    expect(mocks.rpc).toHaveBeenCalledOnce();
  });
  it("meldt behoud van de ronde alleen nadat de nieuwe RPC dat bevestigt", async () => {
    mocks.rpc.mockResolvedValue({ data: { live_updated: true }, error: null });
    expect((await recordMaterialChangeAction(input)).message).toContain("oorspronkelijke eindtijd");
    expect(mocks.rpc).toHaveBeenCalledOnce();
  });
});
