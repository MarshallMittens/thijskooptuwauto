import Image from "next/image";
import Link from "next/link";
import { ArchiveApplicationButton } from "@/components/admin/archive-application-button";
import { LicensePlate } from "@/components/public/license-plate";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatEuroCents } from "@/lib/bids/amount";
import { formatAmsterdamDateTime } from "@/lib/time/format";

type Listing = {
  id: string;
  vehicle: { registration: string; make: string | null; model: string | null; year: number | null };
  condition: { mileageKm: number | null };
  round: { endsAt: string; status: "scheduled" | "active" | "closed" | "cancelled" };
  highestBidCents: number | null;
  ownHighestBidCents: number | null;
  bidCount: number;
  photoUrl: string | null;
};
const labels = { scheduled: "Binnenkort", active: "Bieden mogelijk", closed: "Gesloten", cancelled: "Geannuleerd" } as const;

export function DealerListingFilters({ query, make, status }: { query: string; make: string; status: string }) {
  return <form className="mt-7 grid min-w-0 gap-3 rounded-2xl bg-slate-50 p-4 sm:grid-cols-2 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]" method="get">
    <Input name="q" defaultValue={query} placeholder="Zoek kenteken, merk of model" aria-label="Zoeken" className="min-w-0" />
    <Input name="merk" defaultValue={make} placeholder="Merk" aria-label="Merkfilter" className="min-w-0" />
    <select name="status" defaultValue={status} aria-label="Biedstatus" className="h-10 min-w-0 w-full rounded-md border border-slate-300 bg-white px-3 text-sm"><option value="">Alle statussen</option><option value="active">Actief</option><option value="scheduled">Binnenkort</option><option value="closed">Gesloten</option></select>
    <Button type="submit" className="min-h-10">Filteren</Button>
  </form>;
}

export function DealerListingGrid({ listings, archiveApplicationIds }: { listings: Listing[]; archiveApplicationIds?: Map<string, string> }) {
  return <div className="mt-8 grid min-w-0 gap-5 md:grid-cols-2 xl:grid-cols-3">
    {listings.map(listing => <article key={listing.id} className="relative min-w-0 rounded-2xl border border-slate-200 bg-white [overflow-wrap:anywhere]">
      {archiveApplicationIds?.get(listing.id) && <ArchiveApplicationButton applicationId={archiveApplicationIds.get(listing.id)!} registration={listing.vehicle.registration} className="absolute right-3 top-3 z-10" />}
      {listing.photoUrl ? <Link href={`/dealer/aanbod/${listing.id}`} aria-label={`Bekijk alle foto’s van ${listing.vehicle.registration}`} className="group relative block overflow-hidden rounded-t-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a64b00]"><Image src={listing.photoUrl} alt={`${listing.vehicle.make ?? "Auto"} ${listing.vehicle.model ?? ""}`} width={900} height={600} unoptimized className="aspect-[3/2] w-full object-cover transition-opacity group-hover:opacity-90" /><span className="absolute bottom-3 left-3 rounded-lg bg-black/75 px-3 py-2 text-sm font-bold text-white">Bekijk alle foto’s</span></Link> : <div className="grid aspect-[3/2] place-items-center rounded-t-2xl bg-slate-100 text-sm text-slate-500">Geen goedgekeurde foto</div>}
      <div className="min-w-0 p-5">
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-3"><LicensePlate registration={listing.vehicle.registration} size="small" /><span className="max-w-full rounded-xl bg-slate-100 px-3 py-1 text-xs font-bold">{labels[listing.round.status]}</span></div>
        <h2 className="mt-2 text-xl font-black">{listing.vehicle.make} {listing.vehicle.model}</h2>
        <dl className="mt-4 grid min-w-0 grid-cols-1 gap-3 text-sm min-[400px]:grid-cols-2">
          <Field label="Bouwjaar">{listing.vehicle.year ?? "—"}</Field>
          <Field label="Kilometerstand">{listing.condition.mileageKm?.toLocaleString("nl-NL") ?? "—"} km</Field>
          <Field label="Einde biedronde" wide><time dateTime={listing.round.endsAt}>{formatAmsterdamDateTime(listing.round.endsAt)}</time></Field>
          <Field label="Hoogste bod" accent>{listing.highestBidCents === null ? "Nog geen bod" : formatEuroCents(listing.highestBidCents)}</Field>
          <Field label="Aantal biedingen">{listing.bidCount}</Field>
          {listing.ownHighestBidCents !== null && <Field label="Hoogste bod van jouw bedrijf" wide>{formatEuroCents(listing.ownHighestBidCents)}</Field>}
        </dl>
        <Link href={`/dealer/aanbod/${listing.id}`} className="mt-5 inline-block max-w-full font-bold text-[#a64b00] underline">{listing.round.status === "active" ? "Bekijk voertuig en bied mee" : "Bekijk voertuig"}</Link>
      </div>
    </article>)}
  </div>;
}

function Field({ label, wide = false, accent = false, children }: { label: string; wide?: boolean; accent?: boolean; children: React.ReactNode }) {
  return <div className={`min-w-0 ${wide ? "min-[400px]:col-span-2" : ""}`}><dt className="text-slate-500">{label}</dt><dd className={`font-bold ${accent ? "text-[#a64b00]" : ""}`}>{children}</dd></div>;
}
