import Link from "next/link";
import { RecordListingView } from "@/components/applications/record-listing-view";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";

import { AuctionRefresh } from "@/components/dealer/auction-refresh";
import { BidForm } from "@/components/dealer/bid-form";
import { DealerHeader } from "@/components/dealer/dealer-header";
import { DealerPhotoGallery } from "@/components/dealer/dealer-photo-gallery";
import { requireDealer } from "@/lib/auth/dal";
import { DealerBidHistory } from "@/components/dealer/bid-overviews";
import { getAdminBidderNames } from "@/lib/bids/admin-bidder-names";
import { isCurrentDealerOffer } from "@/lib/bids/dealer-live-offers";
import { createClient } from "@/lib/supabase/server";
import { formatAmsterdamDateTime } from "@/lib/time/format";

export const metadata = { robots: { index: false, follow: false } };

const detailSchema = z.object({
  id: z.string().uuid(),
  vehicle: z.object({ registration: z.string(), make: z.string().nullable(), model: z.string().nullable(), variant: z.string().nullable(), year: z.number().nullable(), fuelType: z.string().nullable(), color: z.string().nullable(), vehicleType: z.string().nullable() }),
  condition: z.object({ mileageKm: z.number().nullable(), damageDescription: z.string().nullable(), technicalIssues: z.string().nullable(), maintenanceDescription: z.string().nullable(), keyCount: z.number().nullable(), remarks: z.string().nullable() }),
  publishedAt: z.string().nullable(),
  vehicleRevisionId: z.string().uuid().optional(),
  vehicleUpdatedAt: z.string().nullable().default(null),
  pendingOwnBid: z.object({ id: z.string().uuid(), amountCents: z.number() }).nullable().default(null),
  photos: z.array(z.object({ id: z.string().uuid(), storagePath: z.string(), sortOrder: z.number() })),
  round: z.object({ id: z.string().uuid(), startsAt: z.string(), endsAt: z.string(), status: z.enum(["scheduled", "active", "closed", "cancelled"]), outcomeStatus: z.string(), minimumIncrementCents: z.number() }),
  highestBidCents: z.number().nullable(),
  nextMinimumBidCents: z.number(),
  bidHistory: z.array(z.object({ id: z.string().uuid(), amountCents: z.number(), createdAt: z.string(), isOwnCompany: z.boolean(), isHighest: z.boolean(), confirmedForRevision: z.boolean().optional() })),
});

export default async function DealerListingPage({ params }: { params: Promise<{ id: string }> }) {
  await requireDealer();
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_dealer_listing", { p_listing_id: id });
  const parsed = detailSchema.safeParse(data);
  if (error || !parsed.success) notFound();
  const listing = parsed.data;
  const conditionDetails = extractConditionDetails(listing.condition.technicalIssues);
  if (!isCurrentDealerOffer(listing.round)) redirect("/dealer?melding=veiling-afgelopen");
  const bidderNames = await getAdminBidderNames(listing.round.id);
  const photos = await Promise.all(listing.photos.map(async (photo) => {
    const { data: signed } = await supabase.storage.from("vehicle-photos").createSignedUrl(photo.storagePath, 300);
    return { id: photo.id, url: signed?.signedUrl ?? null };
  }));

  return <main className="portal-page"><section className="portal-panel dealer-panel">
    <DealerHeader />
    <RecordListingView listingId={listing.id} />
    <Link href="/dealer" className="mt-7 inline-flex font-bold text-[#a64b00] underline">← Terug naar aanbod</Link>
    <div className="mt-6 flex flex-wrap items-start justify-between gap-5">
      <div className="min-w-0"><p className="font-mono font-bold text-[#a64b00]">{listing.vehicle.registration}</p><h1 className="mt-2 text-3xl font-black sm:text-4xl">{listing.vehicle.make} {listing.vehicle.model}</h1><p className="mt-2 text-slate-600">{[listing.vehicle.variant, listing.vehicle.year, listing.vehicle.fuelType].filter(Boolean).join(" · ")}</p></div>
      <div className="min-w-0 max-w-full rounded-xl bg-slate-100 p-4"><p className="text-sm text-slate-500">Biedronde eindigt</p><p className="mt-1 font-bold">{formatAmsterdamDateTime(listing.round.endsAt)}</p><AuctionRefresh endsAt={listing.round.endsAt} active={listing.round.status === "active"} /></div>
    </div>
    {listing.vehicleUpdatedAt && <div className="mt-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950" role="status"><p className="font-bold">Voertuiggegevens bijgewerkt</p><p className="mt-2 text-sm">Gewijzigd op {formatAmsterdamDateTime(listing.vehicleUpdatedAt)}. De eindtijd van deze veiling is ongewijzigd. Controleer de nieuwe gegevens voordat je biedt. Eerdere biedingen zijn bewaard maar moeten opnieuw worden bevestigd; automatisch bieden moet opnieuw worden ingesteld.</p></div>}
    <DealerPhotoGallery photos={photos} />
    <div className="mt-8 grid min-w-0 gap-6 lg:grid-cols-2">
      <section className="min-w-0 rounded-2xl border border-slate-200 p-4 sm:p-6 lg:col-span-2"><h2 className="text-xl font-black">Voertuiggegevens</h2><dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"><Data label="Type" value={listing.vehicle.vehicleType} /><Data label="Bouwjaar" value={listing.vehicle.year} /><Data label="Kleur" value={listing.vehicle.color} /><Data label="Kilometerstand" value={listing.condition.mileageKm === null ? null : `${listing.condition.mileageKm.toLocaleString("nl-NL")} km`} /><Data label="Aantal sleutels" value={listing.condition.keyCount} /></dl></section>
      <section className="min-w-0 rounded-2xl border border-slate-200 p-5 sm:p-8 lg:col-span-2"><h2 className="text-2xl font-black">Staat</h2><dl className="mt-6 grid gap-5 sm:grid-cols-2"><Data label="Schade" value={listing.condition.damageDescription} /><Data label="Schadeverleden" value={conditionDetails.damageHistory} /><Data label="Technische gebreken" value={conditionDetails.technicalIssues} /><Data label="Accucapaciteit (%)" value={conditionDetails.batteryCapacity} /><Data label="Bandenprofiel (mm)" value={conditionDetails.tireDepth} /><Data label="Remmen" value={conditionDetails.brakes} /><Data label="Onderhoud" value={listing.condition.maintenanceDescription} /><Data label="Opmerkingen" value={listing.condition.remarks} /></dl></section>
    </div>
    <div className="mt-8">{listing.round.status === "active" ? <BidForm key={listing.vehicleRevisionId} listingId={listing.id} roundId={listing.round.id} revisionId={listing.vehicleRevisionId} pendingOwnBid={listing.pendingOwnBid} highestBidCents={listing.highestBidCents} nextMinimumBidCents={listing.nextMinimumBidCents} minimumIncrementCents={listing.round.minimumIncrementCents} /> : <p className="rounded-2xl bg-amber-50 p-5 font-semibold text-amber-900">Op dit moment kan niet op deze auto worden geboden. Een gesloten winnaarreservering is nog geen definitieve koop.</p>}</div>
    <section className="mt-8 rounded-2xl border border-slate-200 p-6">
      <h2 className="text-xl font-black">Zichtbare biedhistorie</h2>
      <p className="mt-2 text-sm text-slate-600">{bidderNames !== null ? "Je ziet de bedrijfsnamen omdat je bent ingelogd als admin. Voor andere dealers blijven deze namen verborgen." : "Iedere goedgekeurde garage ziet dezelfde bedragen en tijdstippen. Bedrijfsnamen blijven verborgen; je eigen biedingen zijn gemarkeerd."}</p>
      {listing.bidHistory.length ? <DealerBidHistory bids={listing.bidHistory} bidderNames={bidderNames} /> : <p className="mt-4 text-slate-500">Er zijn nog geen biedingen.</p>}
    </section>
  </section></main>;
}

function Data({ label, value }: { label: string; value: string | number | null }) {
  return <div className="min-w-0 rounded-xl bg-slate-50 p-4"><dt className="text-sm font-bold text-slate-600">{label}</dt><dd className="mt-2 whitespace-pre-wrap break-words leading-relaxed">{value ?? "—"}</dd></div>;
}

function extractConditionDetails(technicalIssues: string | null) {
  const values = { batteryCapacity: "Onbekend", tireDepth: "Onbekend", brakes: "Onbekend", damageHistory: "Onbekend" };
  const notes: string[] = [];
  for (const line of (technicalIssues ?? "").split(/\r?\n/)) {
    const battery = line.match(/^Accucapaciteit:\s*(100%|[0-9]{1,2}%|n\.v\.t\.|onbekend)\s*$/i);
    const tire = line.match(/^Bandenprofiel:\s*(\d{1,2}(?:[.,]\d{1,2})? mm|onbekend)\s*$/i);
    const brakes = line.match(/^Remmen:\s*(goed|matig|versleten|onbekend)\s*$/i);
    const damage = line.match(/^Schadeverleden:\s*(ja|nee|onbekend)\s*$/i);
    if (battery) values.batteryCapacity = battery[1];
    else if (tire) values.tireDepth = tire[1];
    else if (brakes) values.brakes = brakes[1][0].toUpperCase() + brakes[1].slice(1);
    else if (damage) values.damageHistory = damage[1][0].toUpperCase() + damage[1].slice(1);
    else notes.push(line);
  }
  return { ...values, technicalIssues: notes.join("\n").trim() || null };
}
