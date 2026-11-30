import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ createAdminClient: vi.fn(), createRateLimitActorKey: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: mocks.createAdminClient }));
vi.mock("@/lib/security/public-request", () => ({ createRateLimitActorKey: mocks.createRateLimitActorKey, hashDraftToken: vi.fn() }));
vi.mock("@/lib/email/application-confirmation", () => ({ trySendApplicationConfirmation: vi.fn() }));
vi.mock("@/lib/rdw/client", () => ({ lookupRdwVehicle: vi.fn() }));
vi.mock("@/lib/uploads/image", () => ({ inspectAndNormalizePhoto: vi.fn() }));

import { POST } from "./route";
import { LEGAL_VERSION } from "@/lib/legal/documents";

const draftId = "10000000-0000-4000-8000-000000000001";
const input = {
  draftId,
  termsVersion: LEGAL_VERSION,
  idempotencyKey: "20000000-0000-4000-8000-000000000002",
  draftToken: "a".repeat(64),
  photoPaths: [`temporary/${draftId}/0.jpg`],
  payload: {
    vehicle: { registration: "12AB34", make: "TEST", model: "AUTO", year: 2020 },
    condition: { mileageKm: 20000, keyCount: 2 },
    seller: { fullName: "Fictieve Testpersoon", email: "test@example.test", phone: "0612345678", postalCode: "1234AB" },
  },
};
function request(termsAccepted: unknown, photoPaths = input.photoPaths) {
  return new Request("https://example.test/api/applications/finalize", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...input, photoPaths, termsAccepted }),
  });
}

describe("verplicht akkoord voor een openbare autoaanvraag", () => {
  it.each([undefined, "old-version"])("weigert een ontbrekende of verouderde voorwaardenversie: %s", async version => {
    const response=await POST(new Request("https://example.test/api/applications/finalize",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...input,termsAccepted:true,termsVersion:version})}));
    expect(response.status).toBe(400);
    expect((await response.json()).error).toContain("voorwaarden zijn bijgewerkt");
    expect(mocks.createAdminClient).not.toHaveBeenCalled();
  });
  beforeEach(() => vi.clearAllMocks());

  it.each([undefined, null, false, "true", 1])("weigert een aanvraag zonder expliciet boolean akkoord: %s", async value => {
    const response = await POST(request(value));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Ga eerst akkoord met de voorwaarden." });
    expect(mocks.createRateLimitActorKey).not.toHaveBeenCalled();
    expect(mocks.createAdminClient).not.toHaveBeenCalled();
  });

  it("gaat na expliciet akkoord verder met de bestaande fotolijstcontrole", async () => {
    const response = await POST(request(true, ["temporary/invalid.jpg"]));
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Ongeldige fotolijst." });
    expect(mocks.createRateLimitActorKey).toHaveBeenCalledOnce();
    expect(mocks.createAdminClient).not.toHaveBeenCalled();
  });
});
