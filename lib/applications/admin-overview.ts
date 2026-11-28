import "server-only";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { emptyApplicationWorkflow, type ApplicationWorkflow } from "@/lib/applications/overview";

const listingsSchema = z.array(z.object({ id: z.string().uuid(), application_id: z.string().uuid(), status: z.enum(["draft", "published", "withdrawn"]) }));
const dealsSchema = z.array(z.object({ application_id: z.string().uuid(), status: z.string() }));
const roundsSchema = z.array(z.object({ listing_id: z.string().uuid(), status: z.enum(["scheduled", "active", "closed", "cancelled"]), starts_at: z.string().datetime({ offset: true }), ends_at: z.string().datetime({ offset: true }), highest_bid_id: z.string().uuid().nullable(), outcome_status: z.string() }));

export async function loadAdminApplicationWorkflow(applicationIds: string[]) {
  await requireAdmin();
  const observedAt = Date.now();
  const byApplication = new Map<string, ApplicationWorkflow>();
  if (!applicationIds.length) return { ok: true, byApplication, observedAt };
  const client = await createClient();
  const [listingsResult, dealsResult] = await Promise.all([
    client.from("listings").select("id, application_id, status").in("application_id", applicationIds).order("created_at", { ascending: false }).order("id", { ascending: false }),
    client.from("deal_cases").select("application_id, status").in("application_id", applicationIds),
  ]);
  const listings = listingsSchema.safeParse(listingsResult.data);
  const deals = dealsSchema.safeParse(dealsResult.data);
  if (listingsResult.error || dealsResult.error || !listings.success || !deals.success) return { ok: false, byApplication, observedAt };

  const latestListings = new Map<string, z.infer<typeof listingsSchema>[number]>();
  for (const listing of listings.data) if (!latestListings.has(listing.application_id)) latestListings.set(listing.application_id, listing);
  const latestRounds = new Map<string, z.infer<typeof roundsSchema>[number]>();
  const listingIds = Array.from(latestListings.values(), listing => listing.id);
  if (listingIds.length) {
    const result = await client.from("bid_rounds").select("listing_id, status, starts_at, ends_at, highest_bid_id, outcome_status").in("listing_id", listingIds).order("created_at", { ascending: false }).order("id", { ascending: false });
    const rounds = roundsSchema.safeParse(result.data);
    if (result.error || !rounds.success) return { ok: false, byApplication, observedAt };
    for (const round of rounds.data) if (!latestRounds.has(round.listing_id)) latestRounds.set(round.listing_id, round);
  }
  const dealStatuses = new Map(deals.data.map(deal => [deal.application_id, deal.status]));
  for (const applicationId of applicationIds) {
    const listing = latestListings.get(applicationId);
    const round = listing ? latestRounds.get(listing.id) : undefined;
    byApplication.set(applicationId, {
      ...emptyApplicationWorkflow,
      listingStatus: listing?.status ?? null,
      roundStatus: round?.status ?? null,
      startsAt: round?.starts_at ?? null,
      endsAt: round?.ends_at ?? null,
      hasBids: Boolean(round?.highest_bid_id),
      outcomeStatus: round?.outcome_status ?? null,
      dealStatus: dealStatuses.get(applicationId) ?? null,
    });
  }
  return { ok: true, byApplication, observedAt };
}
