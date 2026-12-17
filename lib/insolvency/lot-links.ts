import type { Feed, Listing } from "./geveild";
import { listingStatus } from "./listings";
import type { VehicleLot } from "./model";
import { vehicleLotLabel } from "./vehicle-lot";

// Read the title from a canonical lot link, never request a pasted URL.
export function parseVehicleLot(input: string) {
  const url = input.trim().split(/[?#]/, 1)[0];
  if (!url || url.length > 512) return null;
  const match = /^https:\/\/geveild\.com\/kavel\/([a-z0-9][a-z0-9-]*)-[0-9]+\/$/.exec(url)
    ?? /^https:\/\/www\.troostwijkauctions\.com\/(?:nl\/|en\/)?l\/([a-zA-Z0-9-]+)-A[0-9]+-[0-9]+-[0-9]+$/.exec(url);
  if (!match) return null;
  const label = vehicleLotLabel(match[1]);
  return label ? { url, label } : null;
}

type Evidence = Pick<VehicleLot, "id" | "lot_url" | "auction_date" | "source_url" | "hidden">;

export function attachVehicleLots(feed: Feed, lots: Evidence[], today: string): Feed {
  const byAuction = new Map<string, NonNullable<Listing["vehicleLots"]>>();
  for (const lot of lots) {
    if (lot.hidden || lot.auction_date < today) continue;
    const link = parseVehicleLot(lot.lot_url);
    if (!link) continue;
    const key = lot.source_url + "|" + lot.auction_date;
    const known = byAuction.get(key) ?? [];
    if (!known.some(row => row.url === link.url)) known.push({ id: lot.id, ...link });
    byAuction.set(key, known);
  }
  return { ...feed, items: feed.items.map(item => {
    const row = { ...item };
    // Never inherit a withdrawn link from a previous snapshot.
    delete row.vehicleLots;
    if (listingStatus(item, today) === "running") {
      const links = byAuction.get(item.url + "|" + item.date);
      if (links?.length) row.vehicleLots = links;
    }
    return row;
  }) };
}
