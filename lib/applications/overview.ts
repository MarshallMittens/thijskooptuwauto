export const applicationOverviewGroups = [
  { id: "new", label: "Nieuw binnen" },
  { id: "auction", label: "In de veiling" },
  { id: "sold", label: "Verkocht" },
  { id: "not_sold", label: "Niet verkocht" },
] as const;

export type ApplicationOverviewGroup = (typeof applicationOverviewGroups)[number]["id"];
export type ApplicationWorkflow = {
  listingStatus: "draft" | "published" | "withdrawn" | null;
  roundStatus: "scheduled" | "active" | "closed" | "cancelled" | null;
  startsAt: string | null;
  endsAt: string | null;
  hasBids: boolean;
  outcomeStatus: string | null;
  dealStatus: string | null;
  confirmedActive?: boolean;
};

export const emptyApplicationWorkflow: ApplicationWorkflow = {
  listingStatus: null, roundStatus: null, startsAt: null, endsAt: null,
  hasBids: false, outcomeStatus: null, dealStatus: null,
};

export function getApplicationOverviewStage(
  application: { status: string; soldAt: string | null },
  workflow: ApplicationWorkflow,
  now: number,
): { group: ApplicationOverviewGroup; label: string } {
  if (application.soldAt || workflow.dealStatus === "completed") return { group: "sold", label: "Verkocht" };
  // A genuinely active auction must remain visible to staff, even if a legacy
  // application/deal status is inconsistent. Never overwrite the stored status.
  if (workflow.confirmedActive && workflow.endsAt !== null && Date.parse(workflow.endsAt) > now) {
    const conflict = ["not_sold", "withdrawn"].includes(workflow.dealStatus ?? "") || ["closed", "withdrawn"].includes(application.status);
    return { group: "auction", label: conflict ? "Veiling actief · status controleren" : "Bieden mogelijk" };
  }
  if (["not_sold", "withdrawn"].includes(workflow.dealStatus ?? "") || ["closed", "withdrawn"].includes(application.status)) return { group: "not_sold", label: "Niet verkocht" };
  if (workflow.outcomeStatus === "disputed") return { group: "auction", label: "Afhandeling / geschil" };
  if (["discussing", "agreement_pending", "agreed"].includes(workflow.dealStatus ?? "")) return { group: "auction", label: "In afhandeling" };
  if (workflow.listingStatus !== "published" || !workflow.roundStatus) return { group: "new", label: "Nieuw binnen" };
  if (workflow.roundStatus === "cancelled") return { group: "not_sold", label: "Veiling gestopt" };
  if (workflow.outcomeStatus === "closed_no_bids") return { group: "not_sold", label: "Geen biedingen" };
  const ended = workflow.roundStatus === "closed" || (workflow.endsAt !== null && Date.parse(workflow.endsAt) <= now);
  if (ended) return workflow.hasBids || workflow.outcomeStatus === "closed_with_winner"
    ? { group: "auction", label: "In afhandeling" }
    : { group: "not_sold", label: "Geen biedingen" };
  return { group: "auction", label: workflow.roundStatus === "scheduled" || (workflow.startsAt !== null && Date.parse(workflow.startsAt) > now) ? "Veiling gepland" : "Bieden mogelijk" };
}
