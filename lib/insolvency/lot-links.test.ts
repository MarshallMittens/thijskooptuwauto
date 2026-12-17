import { describe, expect, it } from "vitest";
import type { Feed, Listing } from "./geveild";
import { listingRows, selectListings } from "./listings";
import { attachVehicleLots, parseVehicleLot } from "./lot-links";

const day = "2026-12-17";
const mixed: Listing = {
  url: "https://geveild.com/faillissement/voorbeeld-bedrijf/", company: "Voorbeeld Bouw B.V.", city: "", province: "",
  branch: "magazijn", category: "heftrucks-en-magazijn", house: "", date: day, status: "veiling-loopt", lots: 270,
};
const feed: Feed = { items: [mixed], updated: "2026-12-17T06:00:00Z" };
const van = { id: "1", lot_url: "https://geveild.com/kavel/mercedes-benz-sprinter-315-bestelbus-444/",
  source_url: mixed.url, auction_date: day, hidden: false };
const car = { ...van, id: "2", lot_url: "https://www.troostwijkauctions.com/nl/l/volkswagen-golf-A1-999-2" };
const vehicles = (data: Feed) => selectListings(listingRows(data.items, day), "vehicles");

describe("Voertuigkavels", () => {
  it("vindt een auto en bestelbus in één magazijnveiling en toont iedere kavel maar één keer", () => {
    const data = attachVehicleLots(feed, [van, car, van], day);
    expect(vehicles(data)).toHaveLength(1);
    expect(data.items[0].vehicleLots?.map(k => k.label)).toEqual(["Mercedes-Benz Sprinter", "Volkswagen Golf"]);
    expect(data.items[0].category).toBe("heftrucks-en-magazijn");
    expect(data.items[0].lots).toBe(270);
    expect(vehicles(feed)).toHaveLength(0);
    expect(vehicles(attachVehicleLots(data, [], day))).toHaveLength(0);
  });
  it("houdt datum, bedrijf, status en verbergen gescheiden", () => {
    const data = attachVehicleLots(feed, [
      { ...van, source_url: mixed.url + "andere/" }, { ...van, auction_date: "2026-12-18" },
      { ...van, hidden: true }, { ...van, lot_url: "https://geveild.com/kavel/banden-mercedes-sprinter-45/" },
    ], day);
    expect(vehicles(data)).toHaveLength(0);
    for (const status of ["geveild", "uitgesproken"] as const) {
      expect(vehicles(attachVehicleLots({ ...feed, items: [{ ...mixed, status }] }, [van], day))).toHaveLength(0);
    }
    expect(attachVehicleLots(feed, [van], "2026-12-18").items[0].vehicleLots).toBeUndefined();
  });
  it("verwijdert volginformatie en weigert een onveilige of onherkenbare bron", () => {
    expect(parseVehicleLot(van.lot_url + "?ref=x#test")?.url).toBe(van.lot_url);
    for (const url of ["https://geveild.com.evil.test/kavel/ford-transit-1/", "javascript:alert(1)",
      "https://geveild.com/kavel/../ford-transit-1/", "https://geveild.com/kavel/lasapparaat-1/?ford-transit",
      "https://geveild.com@evil.test/kavel/mercedes-vito-1/", "https://www.troostwijkauctions.com/l/ford-transit"]) {
      expect(parseVehicleLot(url)).toBeNull();
    }
  });
});
