import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import sharp from "sharp";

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
    vehicle_photos: [{ id: "10000000-0000-4000-8000-000000000004", application_id: applicationId, removed_at: null, review_status: "pending", storage_path: "applications/example/first.jpg", size_bytes: 100, sort_order: 0 }],
  };
  const errors = new Set<string>(), queries: string[] = [];
  const from = vi.fn((table: string) => {
    queries.push(table);
    const filters: [string, unknown][] = [];
    const excluded: [string, unknown][] = [];
    const orders: string[] = [];
    const query = {
      select() { return query; },
      eq(field: string, value: unknown) { filters.push([field, value]); return query; },
      is(field: string, value: unknown) { filters.push([field, value]); return query; },
      neq(field: string, value: unknown) { excluded.push([field, value]); return query; },
      order(field: string) { orders.push(field); return query; },
      limit() { return query; },
      async maybeSingle() {
        return errors.has(table) ? { data: null, error: { message: "PRIVATE-DATABASE-ERROR" } } : { data: [...(tables[table]??[])].sort((a,b)=>{ for(const field of orders){if(a[field]!==b[field])return a[field]!<b[field]!?-1:1;}return 0;}).find(row => filters.every(([field, value]) => row[field] === value) && excluded.every(([field,value])=>row[field]!==value)) ?? null, error: null };
      },
    };
    return query;
  });
  const download = vi.fn(async () => ({ data: new Blob([new Uint8Array(await sharp({ create: { width: 4, height: 3, channels: 3, background: "red" } }).jpeg().toBuffer())]), error: null }));
  return { tables, errors, queries, from, download, admin: { from, storage: { from: () => ({ download }) } } as unknown as SupabaseClient };
}

describe("klantbevestiging gebruikt de huidige aanvraag en ontvanger", () => {
  it.each(["photo", "recipient"])("controleert na downloaden opnieuw op intrekking van %s", async changed => {
    const test=fixture(), original=test.download.getMockImplementation()!;
    test.download.mockImplementationOnce(async()=>{
      const result=await original();
      if(changed==="photo")test.tables.vehicle_photos[0].removed_at=new Date().toISOString();
      else test.tables.seller_contacts[0].email="another@example.test";
      return result;
    });
    await expect(loadApplicationConfirmationEmail(test.admin,applicationId,{},"seller@example.test")).rejects.toThrow("application_confirmation_not_eligible");
  });
  it("sluit de eerste aanvraagfoto in, ook vóór beoordeling", async () => {
    const test=fixture();
    test.tables.vehicle_photos.unshift({ ...test.tables.vehicle_photos[0], id: "10000000-0000-4000-8000-000000000005", sort_order: 1, storage_path: "applications/example/second.jpg" });
    const result=await loadApplicationConfirmationEmail(test.admin,applicationId,{},"seller@example.test");
    expect(test.download).toHaveBeenCalledWith("applications/example/first.jpg");
    expect(result.html).toContain("cid:application-first-photo");
    expect(result.attachments[0].content_id).toBe("application-first-photo");
    expect((await sharp(Buffer.from(result.attachments[0].content,"base64")).metadata()).format).toBe("jpeg");
    expect(result.html).not.toContain("applications/example");
  });
  it.each(["removed", "rejected", "foreign", "missing"])("verstuurt geen vreemde of onbeschikbare foto: %s", async reason => {
    const test=fixture();
    if(reason==="removed")test.tables.vehicle_photos[0].removed_at=new Date().toISOString();
    if(reason==="rejected")test.tables.vehicle_photos[0].review_status="rejected";
    if(reason==="foreign")test.tables.vehicle_photos[0].application_id=sellerId;
    if(reason==="missing")test.tables.vehicle_photos=[];
    await expect(loadApplicationConfirmationEmail(test.admin,applicationId,{},"seller@example.test")).rejects.toThrow("application_confirmation_data_unavailable");
    expect(test.download).not.toHaveBeenCalled();
  });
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
