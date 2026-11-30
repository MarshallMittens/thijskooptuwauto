/** Missing filter means live offers; explicit empty filter means all statuses. */
export function getDealerOfferStatus(value: string | undefined): "" | "active" | "scheduled" | "closed" {
  if (value === "" || value === "active" || value === "scheduled" || value === "closed") return value;
  return "active";
}
