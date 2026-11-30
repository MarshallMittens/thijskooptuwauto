import { describe, expect, it } from "vitest";
import { applicationOverviewHref, applicationOverviewTabs, emptyApplicationWorkflow, getApplicationOverviewStage, getApplicationOverviewTab, resolveApplicationOverviewTab, type ApplicationWorkflow } from "./overview";

const now = Date.parse("2026-11-28T12:00:00Z");
const application = { status: "ready", soldAt: null };
const active: ApplicationWorkflow = { ...emptyApplicationWorkflow, listingStatus: "published", roundStatus: "active", startsAt: "2026-11-28T11:00:00Z", endsAt: "2026-11-29T11:00:00Z", outcomeStatus: "pending" };

describe("application overview business groups", () => {
  it("keeps a ready but unpublished application in new arrivals", () => {
    expect(getApplicationOverviewStage(application, emptyApplicationWorkflow, now).group).toBe("new");
  });
  it("recognizes an actual active auction independently of application ready status", () => {
    expect(getApplicationOverviewStage(application, active, now)).toEqual({ group: "auction", label: "Bieden mogelijk" });
  });
  it("keeps an RPC-confirmed active auction visible despite an inconsistent application status", () => {
    expect(getApplicationOverviewStage({ status: "closed", soldAt: null }, { ...active, confirmedActive: true }, now)).toEqual({ group: "auction", label: "Veiling actief · status controleren" });
    expect(getApplicationOverviewStage(application, { ...active, confirmedActive: true }, now)).toEqual({ group: "auction", label: "Bieden mogelijk" });
    expect(getApplicationOverviewStage({ status: "closed", soldAt: "2026-11-28T11:30:00Z" }, { ...active, confirmedActive: true }, now).group).toBe("sold");
  });
  it("labels a future round as planned", () => {
    expect(getApplicationOverviewStage(application, { ...active, startsAt: "2026-11-28T13:00:00Z" }, now).label).toBe("Veiling gepland");
  });
  it("moves an expired empty round to not sold exactly at its deadline", () => {
    expect(getApplicationOverviewStage(application, { ...active, endsAt: "2026-11-28T12:00:00Z" }, now)).toEqual({ group: "not_sold", label: "Geen biedingen" });
    expect(getApplicationOverviewStage(application, { ...active, endsAt: "2026-11-28T12:00:00Z" }, now - 1).group).toBe("auction");
  });
  it("does not call an ended auction with bids sold or failed before a sales decision", () => {
    expect(getApplicationOverviewStage(application, { ...active, roundStatus: "closed", hasBids: true }, now)).toEqual({ group: "follow_up", label: "Uitslag vastleggen" });
  });
  it("keeps an agreed but unfinished sale in follow-up", () => {
    expect(getApplicationOverviewStage(application, { ...active, dealStatus: "agreed" }, now)).toEqual({ group: "follow_up", label: "Akkoord · afhandelen" });
  });
  it("uses an explicit successful sale rather than interpreting a closed application as sold", () => {
    expect(getApplicationOverviewStage({ status: "closed", soldAt: "2026-11-28T11:30:00Z" }, active, now).group).toBe("sold");
    expect(getApplicationOverviewStage({ status: "closed", soldAt: null }, active, now).group).toBe("not_sold");
  });
  it("recognizes a completed existing deal even without a later manual sold marker", () => {
    expect(getApplicationOverviewStage(application, { ...active, dealStatus: "completed" }, now).group).toBe("sold");
  });
  it("retains explicit failed and withdrawn sales", () => {
    for (const status of ["not_sold", "withdrawn"]) expect(getApplicationOverviewStage(application, { ...active, dealStatus: status }, now).group).toBe("not_sold");
  });
  it("returns a withdrawn vehicle needing a fresh review to new arrivals", () => {
    expect(getApplicationOverviewStage({ status: "in_review", soldAt: null }, { ...active, listingStatus: "withdrawn", roundStatus: "cancelled" }, now).group).toBe("new");
  });
  it("keeps a dispute visible for follow-up", () => {
    expect(getApplicationOverviewStage(application, { ...active, outcomeStatus: "disputed", roundStatus: "closed" }, now).label).toBe("Afhandeling / geschil");
  });
});

describe("status tabs and completed auctions", () => {
  const winner = { ...active, roundStatus: "closed" as const, outcomeStatus: "closed_with_winner", hasBids: true };
  it("shows a recorded winner in follow-up, not sold or new, even with a legacy closed status", () => {
    expect(getApplicationOverviewStage({ status: "closed", soldAt: null }, winner, now)).toEqual({ group: "follow_up", label: "Hoogste bod vastgelegd" });
    expect(getApplicationOverviewStage(application, { ...winner, dealStatus: "not_sold" }, now).group).toBe("not_sold");
    expect(getApplicationOverviewStage(application, { ...winner, dealStatus: "completed" }, now).group).toBe("sold");
  });
  it("does not revive a withdrawn historical listing", () => {
    expect(getApplicationOverviewStage({ status: "in_review", soldAt: null }, { ...winner, listingStatus: "withdrawn" }, now).group).toBe("new");
  });
  it("keeps all archives exclusively in the archive tab", () => {
    expect(getApplicationOverviewTab("2026-11-28T12:00:00Z", "follow_up")).toBe("archive");
    expect(getApplicationOverviewTab(null, "follow_up")).toBe("follow_up");
  });
  it("validates URL tabs, preserves old archive URLs and uses a stable default", () => {
    expect(applicationOverviewTabs.map(tab => tab.id)).toEqual(["new", "auction", "follow_up", "sold", "not_sold", "archive"]);
    expect(resolveApplicationOverviewTab("follow_up")).toBe("follow_up");
    expect(resolveApplicationOverviewTab(undefined, "1")).toBe("archive");
    expect(resolveApplicationOverviewTab("//external.test")).toBe("new");
    expect(resolveApplicationOverviewTab(["archive"])).toBe("new");
    expect(applicationOverviewHref("follow_up")).toBe("/beheer/aanvragen?tab=follow_up");
  });
});
