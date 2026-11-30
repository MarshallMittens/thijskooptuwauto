export const applicationOverviewGroups = [
  { id: "new", label: "Nieuw binnen" },
  { id: "auction", label: "In de veiling" },
  { id: "follow_up", label: "In afhandeling" },
  { id: "sold", label: "Verkocht" },
  { id: "not_sold", label: "Niet verkocht" },
] as const;

export type ApplicationOverviewGroup = (typeof applicationOverviewGroups)[number]["id"];
export const applicationOverviewTabs = [...applicationOverviewGroups, { id: "archive", label: "Archief" }] as const;
export type ApplicationOverviewTab = (typeof applicationOverviewTabs)[number]["id"];

export function resolveApplicationOverviewTab(value: unknown, legacyArchive?: unknown): ApplicationOverviewTab {
  if (typeof value === "string" && applicationOverviewTabs.some(tab => tab.id === value)) return value as ApplicationOverviewTab;
  return legacyArchive === "1" ? "archive" : "new";
}
export function applicationOverviewHref(tab: ApplicationOverviewTab) {
  return tab === "new" ? "/beheer/aanvragen" : `/beheer/aanvragen?tab=${tab}`;
}
export function getApplicationOverviewTab(archivedAt: string | null, group: ApplicationOverviewGroup): ApplicationOverviewTab {
  return archivedAt ? "archive" : group;
}

export type ApplicationWorkflow = {
  listingStatus: "draft" | "published" | "withdrawn" | null;
  roundStatus: "scheduled" | "active" | "closed" | "cancelled" | null;
  startsAt: string | null;
  endsAt: string | null;
  hasBids: boolean;
  highestBidId: string | null;
  selectedBidId: string | null;
  outcomeStatus: string | null;
  dealStatus: string | null;
  confirmedActive?: boolean;
};

export const emptyApplicationWorkflow: ApplicationWorkflow = {
  listingStatus: null, roundStatus: null, startsAt: null, endsAt: null,
  hasBids: false, highestBidId: null, selectedBidId: null, outcomeStatus: null, dealStatus: null,
};

export function getApplicationOverviewStage(
  application: { status: string; soldAt: string | null },
  workflow: ApplicationWorkflow,
  now: number,
): { group: ApplicationOverviewGroup; label: string } {
  if (application.soldAt || workflow.dealStatus === "completed") return { group: "sold", label: "Verkocht" };
  if (workflow.confirmedActive && workflow.endsAt !== null && Date.parse(workflow.endsAt) > now) {
    const conflict = ["not_sold", "withdrawn", "discussing", "agreement_pending", "agreed"].includes(workflow.dealStatus ?? "") || ["closed", "withdrawn"].includes(application.status);
    return { group: "auction", label: conflict ? "Veiling actief · status controleren" : "Bieden mogelijk" };
  }
  if (["not_sold", "withdrawn"].includes(workflow.dealStatus ?? "")) return { group: "not_sold", label: "Niet verkocht" };
  if (workflow.outcomeStatus === "disputed") return { group: "follow_up", label: "Afhandeling / geschil" };
  if (workflow.dealStatus === "agreed") return { group: "follow_up", label: "Akkoord · afhandelen" };
  if (["discussing", "agreement_pending"].includes(workflow.dealStatus ?? "")) return { group: "follow_up", label: "In afhandeling" };

  // A published round with a recorded winner is not a completed sale, even
  // if the application has a legacy closed status. A withdrawn historical
  // listing is not resurrected by an old winning bid.
  const currentRound = workflow.listingStatus === "published" && workflow.roundStatus !== null && workflow.roundStatus !== "cancelled";
  if (currentRound && workflow.outcomeStatus === "closed_with_winner") return { group: "follow_up", label: "Hoogste bod vastgelegd" };
  if (["closed", "withdrawn"].includes(application.status)) return { group: "not_sold", label: "Niet verkocht" };
  if (workflow.listingStatus !== "published" || !workflow.roundStatus) return { group: "new", label: "Nieuw binnen" };
  if (workflow.roundStatus === "cancelled") return { group: "not_sold", label: "Veiling gestopt" };
  if (workflow.outcomeStatus === "closed_no_bids") return { group: "not_sold", label: "Geen biedingen" };
  const ended = workflow.roundStatus === "closed" || (workflow.endsAt !== null && Date.parse(workflow.endsAt) <= now);
  if (ended) return workflow.hasBids
    ? { group: "follow_up", label: "Uitslag vastleggen" }
    : { group: "not_sold", label: "Geen biedingen" };
  return { group: "auction", label: workflow.roundStatus === "scheduled" || (workflow.startsAt !== null && Date.parse(workflow.startsAt) > now) ? "Veiling gepland" : "Bieden mogelijk" };
}
