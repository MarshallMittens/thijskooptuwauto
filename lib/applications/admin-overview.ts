import "server-only";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { emptyApplicationWorkflow, type ApplicationWorkflow } from "@/lib/applications/overview";

const listingsSchema = z.array(z.object({ id: z.string().uuid(), application_id: z.string().uuid(), status: z.enum(["draft", "published", "withdrawn"]) }));
// The same staff-only RPC powers the dedicated active-auctions page.
const activeAuctionsSchema = z.array(z.object({ applicationId: z.string().uuid(), listingId: z.string().uuid(), roundId: z.string().uuid(), startsAt: z.string().datetime({ offset: true }), endsAt: z.string().datetime({ offset: true }), bidCount: z.number().int().nonnegative() }));
const dealsSchema = z.array(z.object({ application_id: z.string().uuid(), status: z.string(), selected_bid_id: z.string().uuid().nullable() }));
const roundsSchema = z.array(z.object({ listing_id: z.string().uuid(), status: z.enum(["scheduled", "active", "closed", "cancelled"]), starts_at: z.string().datetime({ offset: true }), ends_at: z.string().datetime({ offset: true }), highest_bid_id: z.string().uuid().nullable(), outcome_status: z.string() }));

export async function loadAdminApplicationWorkflow(applicationIds: string[]) {
  await requireAdmin();
  const observedAt = Date.now();
  const byApplication = new Map<string, ApplicationWorkflow>();
  if (!applicationIds.length) return { ok: true, byApplication, observedAt };
  const client = await createClient();
  const [listingsResult, dealsResult, activeResult] = await Promise.all([
    client.from("listings").select("id, application_id, status").in("application_id", applicationIds).order("created_at", { ascending: false }).order("id", { ascending: false }),
    client.from("deal_cases").select("application_id, status, selected_bid_id").in("application_id", applicationIds),
    client.rpc("list_admin_active_auctions"),
  ]);
  const listings = listingsSchema.safeParse(listingsResult.data);
  const deals = dealsSchema.safeParse(dealsResult.data);
  const activeAuctions = activeAuctionsSchema.safeParse(activeResult.data);
  if (listingsResult.error || dealsResult.error || activeResult.error || !listings.success || !deals.success || !activeAuctions.success) return { ok: false, byApplication, observedAt };
  const activeByApplication = new Map(activeAuctions.data.map(auction => [auction.applicationId, auction]));

  const latestListings = new Map<string, z.infer<typeof listingsSchema>[number]>();
  for (const listing of listings.data) {
    const current = latestListings.get(listing.application_id);
    // A newer historical/draft listing must not obscure the published offer.
    if (!current || (listing.status === "published" && current.status !== "published")) latestListings.set(listing.application_id, listing);
  }
  const latestRounds = new Map<string, z.infer<typeof roundsSchema>[number]>();
  const listingIds = Array.from(latestListings.values(), listing => listing.id);
  if (listingIds.length) {
    const result = await client.from("bid_rounds").select("listing_id, status, starts_at, ends_at, highest_bid_id, outcome_status").in("listing_id", listingIds).order("created_at", { ascending: false }).order("id", { ascending: false });
    const rounds = roundsSchema.safeParse(result.data);
    if (result.error || !rounds.success) return { ok: false, byApplication, observedAt };
    for (const round of rounds.data) {
      const current = latestRounds.get(round.listing_id);
      // The dealer RPC also selects the latest non-cancelled round.
      if (!current || (current.status === "cancelled" && round.status !== "cancelled")) latestRounds.set(round.listing_id, round);
    }
  }
  const dealsByApplication = new Map(deals.data.map(deal => [deal.application_id, deal]));
  for (const applicationId of applicationIds) {
    const listing = latestListings.get(applicationId);
    const round = listing ? latestRounds.get(listing.id) : undefined;
    const active = activeByApplication.get(applicationId);
    const deal = dealsByApplication.get(applicationId);
    if (active) {
      byApplication.set(applicationId, {
        ...emptyApplicationWorkflow, listingStatus: "published", roundStatus: "active",
        startsAt: active.startsAt, endsAt: active.endsAt, hasBids: active.bidCount > 0,
        highestBidId: active.listingId === listing?.id ? round?.highest_bid_id ?? null : null,
        selectedBidId: deal?.selected_bid_id ?? null,
        outcomeStatus: "pending", dealStatus: deal?.status ?? null,
        confirmedActive: true,
      });
      continue;
    }
    byApplication.set(applicationId, {
      ...emptyApplicationWorkflow,
      listingStatus: listing?.status ?? null,
      roundStatus: round?.status ?? null,
      startsAt: round?.starts_at ?? null,
      endsAt: round?.ends_at ?? null,
      hasBids: Boolean(round?.highest_bid_id),
      highestBidId: round?.highest_bid_id ?? null,
      selectedBidId: deal?.selected_bid_id ?? null,
      outcomeStatus: round?.outcome_status ?? null,
      dealStatus: deal?.status ?? null,
    });
  }
  return { ok: true, byApplication, observedAt };
}
