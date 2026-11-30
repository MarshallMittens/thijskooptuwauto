import { describe, expect, it } from "vitest";
import { DEALER_OFFER_STATUS, hasLiveDealerBidLink, isLiveDealerOffer } from "./offer-status";

const now = Date.parse("2026-11-30T12:00:00Z");
const active = {
  status: "active",
  outcomeStatus: "pending",
  startsAt: "2026-11-30T11:00:00Z",
  endsAt: "2026-12-01T11:00:00Z",
};

describe("dealer offer visibility", () => {
  it("uses a fixed active filter instead of trusting a query parameter", () => {
    expect(DEALER_OFFER_STATUS).toBe("active");
  });
  it("allows auctions during the valid bidding window", () => {
    expect(isLiveDealerOffer(active, now)).toBe(true);
    expect(isLiveDealerOffer({ ...active, startsAt: new Date(now).toISOString() }, now)).toBe(true);
  });
  it.each(["closed", "scheduled", "cancelled", "unknown"])("excludes status %s", status => {
    expect(isLiveDealerOffer({ ...active, status }, now)).toBe(false);
  });
  it("excludes a finalized or disputed outcome even if marked active", () => {
    expect(isLiveDealerOffer({ ...active, outcomeStatus: "closed_with_winner" }, now)).toBe(false);
    expect(isLiveDealerOffer({ ...active, outcomeStatus: "disputed" }, now)).toBe(false);
  });
  it("excludes a round exactly at and after its deadline", () => {
    const ended = { ...active, endsAt: new Date(now).toISOString() };
    expect(isLiveDealerOffer(ended, now)).toBe(false);
    expect(isLiveDealerOffer(ended, now + 1)).toBe(false);
    expect(isLiveDealerOffer(ended, now - 1)).toBe(true);
  });
  it("excludes upcoming rounds and malformed timestamps", () => {
    expect(isLiveDealerOffer({ ...active, startsAt: new Date(now + 1).toISOString() }, now)).toBe(false);
    expect(isLiveDealerOffer({ ...active, startsAt: "invalid" }, now)).toBe(false);
    expect(isLiveDealerOffer({ ...active, endsAt: "invalid" }, now)).toBe(false);
  });
  it("only links to active offers from the dealer's own bid history", () => {
    expect(hasLiveDealerBidLink({ roundStatus: "active", roundEndsAt: active.endsAt }, now)).toBe(true);
    expect(hasLiveDealerBidLink({ roundStatus: "closed", roundEndsAt: active.endsAt }, now)).toBe(false);
    expect(hasLiveDealerBidLink({ roundStatus: "active", roundEndsAt: new Date(now).toISOString() }, now)).toBe(false);
  });
});
