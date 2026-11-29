import type { SupabaseClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/config/app-url", () => ({ getAppUrl: () => "https://autos.example.test" }));
import { loadDealerListingEmail } from "./dealer-listing-content";

const ids = {
  listing: "10000000-0000-4000-8000-000000000001", application: "10000000-0000-4000-8000-000000000002",
  revision: "10000000-0000-4000-8000-000000000003", company: "10000000-0000-4000-8000-000000000004",
  actor: "10000000-0000-4000-8000-000000000005", photo: "10000000-0000-4000-8000-000000000006",
  other: "10000000-0000-4000-8000-000000000099",
};
type Row = Record<string, unknown>;
type Query = { table: string; columns?: string; filters: [string, string, unknown][]; orders: [string, boolean][]; limit?: number };
type Tables = Record<string, Row[]>;

function fixture() {
  const tables: Tables = {
    listings: [{ id: ids.listing, application_id: ids.application, vehicle_revision_id: ids.revision, status: "published" }],
    applications: [{ id: ids.application, approved_at: "2026-11-29T11:00:00Z", approved_by: ids.actor, archived_at: null, sold_at: null }],
    companies: [{ id: ids.company, status: "approved", email: "Garage@EXAMPLE.TEST" }],
    bid_rounds: [{ id: ids.other, listing_id: ids.listing, status: "active", outcome_status: "pending", starts_at: "2026-11-29T11:00:00Z", ends_at: "2026-11-30T11:00:00Z", created_at: "2026-11-29T11:00:00Z" }],
    vehicle_revisions: [{ id: ids.revision, snapshot: {
      vehicle: { registration: "12AB34", make: "VOLKSWAGEN", model: "Golf", variant: "Comfortline", year: 2021, fuelType: "Benzine", color: "Grijs", sellerEmail: "private-seller@example.test", internalNote: "INTERNAL-SECRET" },
      condition: { mileageKm: 85000, remarks: "PRIVATE-REMARK" }, seller: { name: "PRIVATE-SELLER" },
    } }],
    vehicle_photos: [{ id: ids.photo, application_id: ids.application, vehicle_revision_id: ids.revision, review_status: "approved", removed_at: null, storage_path: "private-application/photo.png", media_type: "image/png", size_bytes: 512, sort_order: 0 }],
    vehicles: [{ registration_normalized: "MUTABLE00", make: "WRONG-CURRENT-CAR" }],
  };
  const queries: Query[] = [];
  const databaseErrors = new Set<string>();
  const download = vi.fn<(path: string) => Promise<{ data: Blob | null; error: { message: string } | null }>>();
  const bucket = vi.fn(() => ({ download }));
  function from(table: string) {
    const query: Query = { table, filters: [], orders: [] }; queries.push(query);
    const chain = {
      select(columns: string) { query.columns = columns; return chain; },
      eq(column: string, value: unknown) { query.filters.push(["eq", column, value]); return chain; },
      neq(column: string, value: unknown) { query.filters.push(["neq", column, value]); return chain; },
      is(column: string, value: unknown) { query.filters.push(["eq", column, value]); return chain; },
      order(column: string, options: { ascending: boolean }) { query.orders.push([column, options.ascending]); return chain; },
      limit(value: number) { query.limit = value; return chain; },
      async maybeSingle() {
        if (databaseErrors.has(table)) return { data: null, error: { message: "PRIVATE-DATABASE-ERROR" } };
        let rows = (tables[table] ?? []).filter(row => query.filters.every(([op, column, value]) => op === "eq" ? row[column] === value : row[column] !== value));
        rows = [...rows].sort((left, right) => { for (const [column, ascending] of query.orders) { const result = String(left[column]).localeCompare(String(right[column])); if (result) return ascending ? result : -result; } return 0; });
        if (query.limit) rows = rows.slice(0, query.limit);
        return { data: rows[0] ?? null, error: null };
      },
    };
    return chain;
  }
  return { tables, queries, databaseErrors, download, bucket, admin: { from: vi.fn(from), storage: { from: bucket } } as unknown as SupabaseClient };
}
function notification() {
  return { event_type: "listing.published", entity_type: "listing", entity_id: ids.listing, recipient: "garage@example.test", payload: { listing_id: ids.listing }, idempotency_key: `listing.published:${ids.listing}:${ids.company}` };
}

describe("afgeschermde inhoud voor nieuw dealeraanbod", () => {
  let test: ReturnType<typeof fixture>;
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date("2026-11-29T12:00:00Z"));
    test = fixture();
    const input = await sharp({ create: { width: 1600, height: 1000, channels: 3, background: "#1554d1" } }).withMetadata({ orientation: 6 }).png().toBuffer();
    test.download.mockResolvedValue({ data: new Blob([new Uint8Array(input)]), error: null });
  });
  afterEach(() => vi.useRealTimers());

  it.each([
    { event_type: "application.received" }, { entity_type: "application" }, { entity_id: "invalid" },
    { payload: { listing_id: ids.other } }, { payload: {} },
    { idempotency_key: `listing.published:${ids.other}:${ids.company}` },
    { idempotency_key: `listing.published:${ids.listing}:not-a-company` },
    { idempotency_key: `listing.published:${ids.listing}:${ids.company}:extra` },
  ])("weigert een gemanipuleerde notificatie vóór gegevensqueries: %j", async patch => {
    await expect(loadDealerListingEmail(test.admin, { ...notification(), ...patch })).rejects.toThrow("dealer_listing_invalid_notification");
    expect(test.admin.from).not.toHaveBeenCalled(); expect(test.bucket).not.toHaveBeenCalled();
  });

  it.each([null, { ...notification(), idempotency_key: null }, { ...notification(), idempotency_key: 12 }])("weigert een ongeldige runtimevorm vóór verwerking: %j", async input => {
    await expect(loadDealerListingEmail(test.admin, input as unknown as Parameters<typeof loadDealerListingEmail>[1])).rejects.toThrow(/^dealer_listing_invalid_notification$/);
    expect(test.admin.from).not.toHaveBeenCalled(); expect(test.bucket).not.toHaveBeenCalled();
  });

  it.each<[string, string, unknown]>([
    ["listings", "status", "draft"], ["listings", "status", "withdrawn"],
    ["applications", "approved_at", null], ["applications", "approved_by", null],
    ["applications", "archived_at", "2026-11-29T11:59:00Z"], ["applications", "sold_at", "2026-11-29T11:59:00Z"],
    ["companies", "status", "blocked"], ["companies", "status", "pending"], ["companies", "email", "other@example.test"],
    ["bid_rounds", "status", "scheduled"], ["bid_rounds", "status", "closed"],
    ["bid_rounds", "outcome_status", "closed_with_winner"], ["bid_rounds", "ends_at", "2026-11-29T12:00:00Z"],
    ["bid_rounds", "starts_at", "2026-11-29T12:00:01Z"],
  ])("weigert ongeschikt aanbod vóór foto-opvraag: %s.%s=%s", async (table, column, value) => {
    test.tables[table][0][column] = value;
    await expect(loadDealerListingEmail(test.admin, notification())).rejects.toThrow("dealer_listing_not_eligible");
    expect(test.queries.map(q => q.table)).not.toContain("vehicle_photos"); expect(test.bucket).not.toHaveBeenCalled();
  });

  it("kiest de laatste niet-geannuleerde ronde en valt niet terug op een oudere actieve ronde", async () => {
    test.tables.bid_rounds.push({ ...test.tables.bid_rounds[0], id: ids.photo, status: "closed", created_at: "2026-11-29T11:30:00Z" });
    await expect(loadDealerListingEmail(test.admin, notification())).rejects.toThrow("dealer_listing_not_eligible");
    expect(test.bucket).not.toHaveBeenCalled();
  });

  it.each<[string, unknown]>([
    ["review_status", "pending"], ["removed_at", "2026-11-29T11:59:00Z"],
    ["application_id", ids.other], ["vehicle_revision_id", ids.other], ["size_bytes", 10 * 1024 * 1024 + 1],
    ["storage_path", "https://private.example.test/photo.jpg"], ["storage_path", "../other/photo.jpg"],
  ])("weigert een ongeoorloofde foto vóór downloaden: %s", async (column, value) => {
    test.tables.vehicle_photos[0][column] = value;
    await expect(loadDealerListingEmail(test.admin, notification())).rejects.toThrow("dealer_listing_photo_unavailable");
    expect(test.bucket).not.toHaveBeenCalled();
  });

  it("weigert ontbrekende foto en geeft opslagfouten niet door", async () => {
    test.tables.vehicle_photos = [];
    await expect(loadDealerListingEmail(test.admin, notification())).rejects.toThrow("dealer_listing_photo_unavailable");
    expect(test.download).not.toHaveBeenCalled();
    test = fixture(); test.download.mockResolvedValue({ data: null, error: { message: "PRIVATE-STORAGE-PATH" } });
    await expect(loadDealerListingEmail(test.admin, notification())).rejects.toThrow(/^dealer_listing_photo_unavailable$/);
  });

  it.each(["listings", "applications", "companies", "bid_rounds", "vehicle_revisions", "vehicle_photos"])("sluit af bij databasefout in %s zonder privébestand", async table => {
    test.databaseErrors.add(table);
    await expect(loadDealerListingEmail(test.admin, notification())).rejects.toThrow(/^dealer_listing_(not_eligible|revision_unavailable|photo_unavailable)$/);
    expect(test.download).not.toHaveBeenCalled();
  });

  it("weigert ongeldige afbeeldingbytes", async () => {
    test.download.mockResolvedValue({ data: new Blob(["not an image"]), error: null });
    await expect(loadDealerListingEmail(test.admin, notification())).rejects.toThrow(/^dealer_listing_photo_unavailable$/);
  });

  it("weigert een te groot opslagbestand voordat de inhoud wordt ingelezen", async () => {
    const file = new Blob([new Uint8Array(10 * 1024 * 1024 + 1)]);
    const read = vi.spyOn(file, "arrayBuffer");
    test.download.mockResolvedValue({ data: file, error: null });
    await expect(loadDealerListingEmail(test.admin, notification())).rejects.toThrow("dealer_listing_photo_unavailable");
    expect(read).not.toHaveBeenCalled();
  });

  it("geeft onverwachte SDK-fouten alleen als vaste foutcode door", async () => {
    vi.mocked(test.admin.from).mockImplementation(() => { throw new Error("PRIVATE-SDK-ERROR"); });
    await expect(loadDealerListingEmail(test.admin, notification())).rejects.toThrow(/^dealer_listing_content_unavailable$/);
    expect(test.download).not.toHaveBeenCalled();
  });

  it.each<[string, string, unknown]>([
    ["applications", "archived_at", "2026-11-29T12:00:00Z"], ["applications", "sold_at", "2026-11-29T12:00:00Z"],
    ["applications", "approved_by", null], ["listings", "status", "withdrawn"], ["listings", "vehicle_revision_id", ids.other],
    ["companies", "status", "blocked"], ["companies", "email", "changed-recipient@example.test"],
    ["bid_rounds", "status", "closed"], ["bid_rounds", "outcome_status", "closed_with_winner"],
    ["bid_rounds", "starts_at", "2026-11-29T12:00:01Z"], ["bid_rounds", "ends_at", "2026-11-30T12:00:00Z"],
  ])("geeft geen bijlage terug als toestemming tijdens downloaden vervalt: %s.%s", async (table, column, value) => {
    const download = test.download.getMockImplementation();
    if (!download) throw new Error("missing test download");
    test.download.mockImplementation(async path => {
      const response = await download(path);
      test.tables[table][0][column] = value;
      return response;
    });
    await expect(loadDealerListingEmail(test.admin, notification())).rejects.toThrow(/^dealer_listing_not_eligible$/);
    expect(test.download).toHaveBeenCalledOnce();
  });

  it.each<[string, unknown]>([
    ["removed_at", "2026-11-29T12:00:00Z"], ["review_status", "rejected"],
    ["vehicle_revision_id", ids.other], ["application_id", ids.other], ["storage_path", "private-application/replaced.png"],
  ])("geeft geen foto vrij die tijdens het lezen is veranderd: %s", async (column, value) => {
    const download = test.download.getMockImplementation();
    if (!download) throw new Error("missing test download");
    test.download.mockImplementation(async path => {
      const response = await download(path);
      if (!response.data) throw new Error("missing test photo");
      const read = response.data.arrayBuffer.bind(response.data);
      vi.spyOn(response.data, "arrayBuffer").mockImplementation(async () => {
        const bytes = await read();
        test.tables.vehicle_photos[0][column] = value;
        return bytes;
      });
      return response;
    });
    await expect(loadDealerListingEmail(test.admin, notification())).rejects.toThrow(/^dealer_listing_photo_unavailable$/);
    expect(test.download).toHaveBeenCalledOnce();
  });

  it("weigert de mail als tijdens downloaden een nieuwe ronde begint", async () => {
    const download = test.download.getMockImplementation();
    if (!download) throw new Error("missing test download");
    test.download.mockImplementation(async path => {
      const response = await download(path);
      test.tables.bid_rounds.push({ ...test.tables.bid_rounds[0], id: ids.photo, created_at: "2026-11-29T12:00:00Z" });
      return response;
    });
    await expect(loadDealerListingEmail(test.admin, notification())).rejects.toThrow(/^dealer_listing_not_eligible$/);
    expect(test.download).toHaveBeenCalledOnce();
  });

  it("bouwt alleen revisiegegevens met een veilige ingebedde JPEG zonder metadata of verkopersgegevens", async () => {
    test.tables.bid_rounds.push({ ...test.tables.bid_rounds[0], status: "cancelled", created_at: "2026-11-29T11:45:00Z" });
    test.tables.vehicle_photos.unshift({ ...test.tables.vehicle_photos[0], id: ids.other, storage_path: "private-application/later.png", sort_order: 0 });
    const result = await loadDealerListingEmail(test.admin, notification());
    expect(result.html).toContain("VOLKSWAGEN"); expect(result.html).toContain("Golf"); expect(result.html).toContain("12-AB-34");
    expect(result.text).toContain("85.000"); expect(result.html).toContain("cid:dealer-listing-photo");
    expect(result.html).toContain(`https://autos.example.test/dealer/aanbod/${ids.listing}`);
    for (const privateValue of ["private-application", "private-seller@example.test", "INTERNAL-SECRET", "PRIVATE-REMARK", "PRIVATE-SELLER", "WRONG-CURRENT-CAR"]) expect(JSON.stringify(result)).not.toContain(privateValue);
    expect(test.queries.map(q => q.table)).not.toContain("vehicles");
    expect(test.bucket).toHaveBeenCalledWith("vehicle-photos"); expect(test.download).toHaveBeenCalledExactlyOnceWith("private-application/photo.png");
    expect(result.attachments).toHaveLength(1);
    const attachment = result.attachments[0];
    expect(attachment).toMatchObject({ filename: "auto.jpg", content_type: "image/jpeg", content_id: "dealer-listing-photo" });
    const metadata = await sharp(Buffer.from(attachment.content, "base64")).metadata();
    expect(metadata.format).toBe("jpeg"); expect(metadata.width).toBeLessThanOrEqual(1200); expect(metadata.height).toBeLessThanOrEqual(900);
    expect(metadata.exif).toBeUndefined(); expect(metadata.orientation).toBeUndefined();
  });
});
