/** The public dealer marketplace only displays auctions that are live now. */
export const DEALER_OFFER_STATUS = "active" as const;

export function isLiveDealerOffer(
  round: { status: string; startsAt: string; endsAt: string; outcomeStatus: string },
  now: number,
): boolean {
  const startsAt = Date.parse(round.startsAt);
  const endsAt = Date.parse(round.endsAt);
  return round.status === DEALER_OFFER_STATUS
    && round.outcomeStatus === "pending"
    && Number.isFinite(startsAt)
    && Number.isFinite(endsAt)
    && startsAt <= now
    && now < endsAt;
}

/** The dealer's own bid history remains accessible, but old offers do not link to public vehicle details. */
export function hasLiveDealerBidLink(bid: { roundStatus: string; roundEndsAt: string }, now: number): boolean {
  const endsAt = Date.parse(bid.roundEndsAt);
  return bid.roundStatus === DEALER_OFFER_STATUS && Number.isFinite(endsAt) && now < endsAt;
}
