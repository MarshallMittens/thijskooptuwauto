import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/config/app-url", () => ({ getAppUrl: () => "https://autos.example.test" }));
import { loadApplicationConfirmationEmail } from "./application-confirmation-content";

const applicationId = "10000000-0000-4000-8000-000000000001";
const sellerId = "10000000-0000-4000-8000-000000000002";
const vehicleId = "10000000-0000-4000-8000-000000000003";
function fixture() {
  const tables: Record<string, Record<string, unknown>[]> = {
    applications: [{ id: applicationId, vehicle_id: vehicleId, seller_contact_id: sellerId, public_reference: "abcdefabcdefabcdefabcdef" }],
    seller_contacts: [{ id: sellerId, full_name: "Voorbeeld Verkoper", email: "SELLER@example.test" }],
    vehicles: [{ id: vehicleId, registration_normalized: "12AB34", make: "Kia", model: "Ceed", variant: "Voorbeeld", year: 2021, fuel_type: "Benzine", color: "Grijs" }],
    condition_reports: [{ application_id: applicationId, mileage_km: 85000, key_count: 2 }],
  };
  const errors = new Set<string>(), queries: string[] = [];
  const from = vi.fn((table: string) => {
    queries.push(table);
    const filters: [string, unknown][] = [];
    const query = {
      select() { return query; },
      eq(field: string, value: unknown) { filters.push([field, value]); return query; },
      async maybeSingle() {
        return errors.has(table) ? { data: null, error: { message: "PRIVATE-DATABASE-ERROR" } } : { data: tables[table]?.find(row => filters.every(([field, value]) => row[field] === value)) ?? null, error: null };
      },
    };
    return query;
  });
  return { tables, errors, queries, from, admin: { from } as unknown as SupabaseClient };
}

describe("klantbevestiging gebruikt de huidige aanvraag en ontvanger", () => {
  it("bouwt de bestaande huisstijl vanuit databasegegevens en de juiste verkoper", async () => {
    const test = fixture();
    const result = await loadApplicationConfirmationEmail(test.admin, applicationId, { full_name: "UNTRUSTED-OLD-NAME" }, "seller@EXAMPLE.TEST");
    expect(result.html).toContain("Voorbeeld Verkoper"); expect(result.html).toContain("12-AB-34"); expect(result.html).toContain("Kia");
    expect(result.html).toContain("/emails/bedankt-autoaanmelding.png"); expect(result.text).toContain("85.000");
    expect(JSON.stringify(result)).not.toContain("UNTRUSTED-OLD-NAME"); expect(JSON.stringify(result)).not.toContain("SELLER@example.test");
  });
  it("weigert een oude of vreemde ontvanger voordat voertuiggegevens worden opgehaald", async () => {
    const test = fixture();
    await expect(loadApplicationConfirmationEmail(test.admin, applicationId, {}, "stranger@example.test")).rejects.toThrow(/^application_confirmation_not_eligible$/);
    expect(test.queries).toEqual(["applications", "seller_contacts"]);
  });
  it.each([["invalid", "seller@example.test"], [applicationId, "bad-address"]])("weigert ongeldige invoer zonder queries", async (id, recipient) => {
    const test = fixture();
    await expect(loadApplicationConfirmationEmail(test.admin, id, {}, recipient)).rejects.toThrow(/^application_confirmation_invalid$/);
    expect(test.from).not.toHaveBeenCalled();
  });
  it.each(["applications", "seller_contacts", "vehicles", "condition_reports"])("verbergt databasefouten in %s achter een vaste foutcode", async table => {
    const test = fixture(); test.errors.add(table);
    await expect(loadApplicationConfirmationEmail(test.admin, applicationId, {}, "seller@example.test")).rejects.toThrow(/^application_confirmation_data_unavailable$/);
  });
  it("verbergt onverwachte SDK-fouten", async () => {
    const test = fixture(); test.from.mockImplementation(() => { throw new Error("PRIVATE-SDK-ERROR"); });
    await expect(loadApplicationConfirmationEmail(test.admin, applicationId, {}, "seller@example.test")).rejects.toThrow(/^application_confirmation_data_unavailable$/);
  });
  it("accepteert een ontbrekend optioneel conditierapport en laat onbekende velden weg", async () => {
    const test = fixture(); test.tables.condition_reports = [];
    const result = await loadApplicationConfirmationEmail(test.admin, applicationId, {}, "seller@example.test");
    expect(result.html).not.toContain("undefined"); expect(result.html).not.toContain(">null<");
    expect(result.html).toContain("12-AB-34");
  });
});
