import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/auto-aanmelden/verder/route";
import { POST } from "./route";

const rpc = vi.hoisted(() => vi.fn());
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: () => ({ rpc }) }));
vi.mock("@/lib/security/public-request", async () => ({
  ...(await import("@/lib/security/public-request-core")), createRateLimitActorKey: () => "b".repeat(64),
}));

const attempt = "00000000-0000-4000-8000-000000000123";
const vehicle = { registration: "ZZZZZZ", make: "DEMO", model: "Voorbeeld", variant: "Test", year: "2017", fuelType: "Benzine", color: "Wit", vehicleType: "Auto" };
const condition = {
  mileageKm: "72000", keyCount: "2", interiorRating: "3", exteriorRating: "4", transport: "in overleg",
  options: ["Airco"], customOptions: ["Testoptie"], batteryCapacity: "", tireDepth: "3,5",
  brakeCondition: "goed", damageHistory: "onbekend", damageDescription: "", damageNotes: "deuk",
  technicalIssues: "", technicalNotes: "", maintenanceDescription: "", maintenanceNotes: "",
  interiorNotes: "", smokeOrPets: "", maintenanceRecords: "", vatStatus: "", privatelyDriven: "", remarks: "",
};
const payload = { vehicle, condition };
const issue = { action: "issue", attempt, payload };
function request(body: unknown, origin = "https://example.test") {
  return POST(new Request("https://example.test/api/applications/handoff", {
    method: "POST", headers: { origin, "Content-Type": "application/json" }, body: JSON.stringify(body),
  }));
}

describe("photo handoff", () => {
  beforeEach(() => { rpc.mockReset(); });
  it("uses a separate token, only stores its hash and preserves the editable fields", async () => {
    rpc.mockResolvedValue({ data: { state: "ready", expiresAt: "2030-01-01T10:00:00Z" } });
    const response = await request(issue);
    expect(response.headers.get("cache-control")).toContain("no-store");
    const { token } = await response.json();
    expect(token).toMatch(/^[\w-]{43}$/);
    const args = rpc.mock.calls[0][1];
    expect(args.p_payload).toEqual(payload);
    expect(args.p_token_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(JSON.stringify(args)).not.toContain(token);
    rpc.mockResolvedValue({ data: { state: "claimed", payload } });
    expect(await (await request({ action: "status", attempt, token })).json()).toEqual({ state: "claimed" });
    expect(rpc.mock.calls[1][1].p_token_hash).toBe(args.p_token_hash);
  });
  it("rejects foreign sites, unusable state, contacts, files and unwanted fields", async () => {
    expect((await request(issue, "https://other.example")).status).toBe(403);
    for (const extra of [{ seller: {} }, { photos: [] }, { termsAccepted: true }, { condition: { ...condition, transport: "" } }]) {
      expect((await request({ ...issue, payload: { ...payload, ...extra } })).status).toBe(400);
    }
    expect((await request({ action: "claim", token: "bad" })).status).toBe(400);
    expect(rpc).not.toHaveBeenCalled();
  });
  it("keeps landing-page visits out of analytics and never redeems a GET", async () => {
    const response = await GET();
    expect(response.headers.get("referrer-policy")).toBe("no-referrer");
    const html = await response.text();
    expect(html).not.toContain("googletagmanager");
    expect(html.indexOf("history.replaceState")).toBeLessThan(html.indexOf("await fetch"));
    expect(rpc).not.toHaveBeenCalled();
  });
  it("returns a recoverable error without exposing database details", async () => {
    rpc.mockResolvedValue({ error: { message: "private" } });
    const response = await request(issue);
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ state: "unavailable" });
  });
});
