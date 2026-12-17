import { describe, expect, it } from "vitest";
import type { Listing } from "./geveild";
import { listingReason, listingRows, listingStatus, recentSnapshot } from "./listings";

const today = "2026-12-17";
const item: Listing = {
  company: "Voorbeeld BV", city: "", province: "", date: today, status: "veiling-loopt", lots: 78,
  url: "https://geveild.com/faillissement/voorbeeld/", category: "", branch: "", house: "",
};
describe("Selectie voor Thijs", () => {
  it("verwart kavelvolume en machines niet met een wagenpark", () => {
    expect(listingReason(item)).toBeNull();
    expect(listingReason({ ...item, category: "machines-en-industrie" })).toBeNull();
    expect(listingReason({ ...item, category: "autos-en-voertuigen" })).toMatch(/voertuigen/);
    expect(listingReason({ ...item, company: "Voorbeeld Taxi BV" })).toMatch(/Vervoer/);
  });
  it("herkent alle acht branches zonder een veiling te veronderstellen", () => {
    for (const name of ["Koeriers", "Installatietechniek", "Bouw", "Autoverhuur", "Schoonmaak", "Beveiliging", "Hoveniers", "Thuiszorg"]) {
      const row = { ...item, status: "uitgesproken" as const, company: "Voorbeeld " + name };
      expect(listingReason(row)).toBeTruthy();
      expect(listingStatus(row, "2026-12-19")).toBe("declared");
    }
  });
  it("rangschikt de eerstvolgende veiling voor de nieuwste uitspraken en sluit verlopen veilingen uit", () => {
    const auction = { ...item, branch: "autos" };
    const rows = listingRows([
      { ...auction, date: "2026-12-28" }, { ...auction, status: "uitgesproken", date: "2026-12-13" },
      { ...auction, date: "2026-12-15" }, { ...auction, status: "uitgesproken", date: "2026-12-16" },
      auction, { ...auction, status: "geveild" },
    ], today);
    expect(rows.filter(r => r.priority).map(r => r.item.date)).toEqual([today, "2026-12-28", "2026-12-16", "2026-12-13"]);
    expect(rows.filter(r => r.status === "ended")).toHaveLength(2);
  });
  it("toont alleen een recente reservekopie bij een storing", () => {
    const feed = { updated: "2026-12-16T08:30:00Z", items: [item] };
    const now = new Date("2026-12-17T09:00:00Z");
    expect(recentSnapshot(feed, feed.updated, now)).toEqual(feed);
    for (const date of [null, "", "2026-12-15T08:59:59Z"]) expect(recentSnapshot(feed, date, now)).toBeNull();
  });
});
