import { analyse } from "./analyse";
import type { Feed, Listing } from "./geveild";

export function listingStatus(item: Listing, today: string): "running" | "ended" | "declared" {
  if (item.status === "uitgesproken") return "declared";
  return item.status === "geveild" || item.date < today ? "ended" : "running";
}

function vehicleCategory(item: Listing) {
  return item.branch === "autos" || item.category === "autos-en-voertuigen";
}

// A category is a reason to check lots, never a count of available vehicles.
export function listingReason(item: Listing): string | null {
  if (item.vehicleLots?.length) return item.vehicleLots.length === 1 ? "Voertuigkavel gevonden" : "Voertuigkavels gevonden";
  if (vehicleCategory(item)) return "Rubriek Auto’s en voertuigen";
  const result = analyse({ name: item.company, summary: item.branch });
  if (result.sector) return result.sector;
  if (/\b(?:taxi\w*|transport\w*|logistiek\w*|distributie\w*|verhuis\w*|goederenvervoer|bezorgdienst\w*)\b/i.test(item.company)) return "Vervoer en logistiek";
  if (/\b(?:auto(?:bedrijf|handel|service|mobielen|garage)|garagebedrijf|trucks?|bedrijfswagens?|bestelbussen|wagenpark)\b/i.test(item.company)) return "Voertuigen in bedrijfsnaam";
  if (item.category === "bouw-en-grondverzet") return "Rubriek Bouw en grondverzet";
  return null;
}

export const selections = {
  priority: "Kansrijk", running: "Lopende veilingen", vehicles: "Voertuigveilingen",
  declared: "Uitspraken", ended: "Afgelopen", all: "Alle",
};
export type Selection = keyof typeof selections;

export function listingRows(items: Listing[], today: string) {
  const ranks = { running: 0, declared: 1, ended: 2 };
  return items.map(item => {
    const status = listingStatus(item, today);
    const reason = listingReason(item);
    return { item, status, reason, priority: !!reason && status !== "ended" };
  }).sort((a, b) => ranks[a.status] - ranks[b.status]
    || (a.status === "running" ? a.item.date.localeCompare(b.item.date) : b.item.date.localeCompare(a.item.date))
    || a.item.company.localeCompare(b.item.company, "nl"));
}

export function selectListings(rows: ReturnType<typeof listingRows>, key: Selection) {
  if (key === "all") return rows;
  if (key === "priority") return rows.filter(row => row.priority);
  if (key === "vehicles") return rows.filter(({ status, item }) =>
    status === "running" && (vehicleCategory(item) || !!item.vehicleLots?.length));
  return rows.filter(row => row.status === key);
}

export function recentSnapshot(feed: Feed | null, checked: string | null, now: Date) {
  const cutoff = now.getTime() - 48 * 3600000;
  return checked && feed && Date.parse(checked) > cutoff && Date.parse(feed.updated) > cutoff ? feed : null;
}
