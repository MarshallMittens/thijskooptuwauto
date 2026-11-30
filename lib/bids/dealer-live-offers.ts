import "server-only";
import { hasLiveDealerBidLink, isLiveDealerOffer } from "./offer-status";

type OfferRound = Parameters<typeof isLiveDealerOffer>[0];
type BidRound = Parameters<typeof hasLiveDealerBidLink>[0];

// Evaluate the clock at the server data boundary, not in presentation components.
export function filterCurrentDealerOffers<T extends { round: OfferRound }>(offers: T[]): T[] {
  const observedAt = Date.now();
  return offers.filter(offer => isLiveDealerOffer(offer.round, observedAt));
}

export function isCurrentDealerOffer(round: OfferRound): boolean {
  return isLiveDealerOffer(round, Date.now());
}

export function markCurrentDealerBidLinks<T extends BidRound>(bids: T[]): (T & { linkToOffer: boolean })[] {
  const observedAt = Date.now();
  return bids.map(bid => ({ ...bid, linkToOffer: hasLiveDealerBidLink(bid, observedAt) }));
}
