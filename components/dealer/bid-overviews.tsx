import Link from "next/link";
import { formatEuroCents } from "@/lib/bids/amount";
import { formatAmsterdamDateTime } from "@/lib/time/format";

type OwnBid = { id: string; listingId: string; registration: string; make: string | null; model: string | null; amountCents: number; highestBidCents: number | null; isHighest: boolean; createdAt: string; roundEndsAt: string; roundStatus: string; linkToOffer: boolean; confirmedForRevision?: boolean };
type HistoryBid = { id: string; amountCents: number; createdAt: string; isHighest: boolean; isOwnCompany: boolean; confirmedForRevision?: boolean };

export function DealerBidsList({ bids }: { bids: OwnBid[] }) {
  return <ul aria-label="Mijn biedingen" className="mt-8 min-w-0 divide-y divide-slate-200 rounded-2xl border border-slate-200">
    {bids.map(bid => <li key={bid.id} className="grid min-w-0 gap-4 p-4 [overflow-wrap:anywhere] lg:grid-cols-[minmax(0,1fr)_minmax(0,3fr)]">
      <div className="min-w-0">{bid.linkToOffer ? <Link href={`/dealer/aanbod/${bid.listingId}`} className="inline-block max-w-full font-bold text-[#a64b00] underline">{bid.registration}</Link> : <span className="font-bold">{bid.registration}</span>}<p className="mt-1 text-sm text-slate-500">{bid.make} {bid.model}</p></div>
      <dl className="grid min-w-0 grid-cols-1 gap-4 text-sm min-[400px]:grid-cols-2 xl:grid-cols-4">
        <Field label="Jouw bod"><span className="font-bold">{formatEuroCents(bid.amountCents)}</span>{bid.isHighest && <Highest />}{bid.confirmedForRevision === false && <span className="ml-2 inline-block rounded bg-amber-100 px-2 py-1 text-xs text-amber-900">Eerdere voertuigversie</span>}</Field>
        <Field label="Hoogste bod">{bid.highestBidCents === null ? "—" : formatEuroCents(bid.highestBidCents)}</Field>
        <Field label="Geplaatst"><time dateTime={bid.createdAt}>{formatAmsterdamDateTime(bid.createdAt)}</time></Field>
        <Field label="Ronde">{bid.roundStatus}<span className="block text-slate-500">tot <time dateTime={bid.roundEndsAt}>{formatAmsterdamDateTime(bid.roundEndsAt)}</time></span></Field>
      </dl>
    </li>)}
  </ul>;
}

export function DealerBidHistory({ bids, bidderNames }: { bids: HistoryBid[]; bidderNames: Map<string, string> | null }) {
  return <ul aria-label="Zichtbare biedhistorie" className="mt-4 min-w-0 divide-y divide-slate-200">
    {bids.map(bid => <li key={bid.id} className="py-4 [overflow-wrap:anywhere]"><dl className="grid min-w-0 gap-3 text-sm sm:grid-cols-3">
      <Field label="Bedrag"><span className="font-bold">{formatEuroCents(bid.amountCents)}</span>{bid.isHighest && <Highest />}{bid.confirmedForRevision === false && <span className="ml-2 inline-block rounded bg-amber-100 px-2 py-1 text-xs text-amber-900">Eerdere voertuigversie</span>}</Field>
      <Field label="Geplaatst"><time dateTime={bid.createdAt}>{formatAmsterdamDateTime(bid.createdAt)}</time></Field>
      <Field label={bidderNames !== null ? "Garage / bieder" : "Herkomst"}>{bidderNames !== null ? bidderNames.get(bid.id) ?? "Naam niet beschikbaar" : bid.isOwnCompany ? "Jouw bedrijf" : "Andere garage"}{bidderNames !== null && bid.isOwnCompany && <span className="ml-2 text-xs text-slate-500">(jouw bedrijf)</span>}</Field>
    </dl></li>)}
  </ul>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="min-w-0"><dt className="text-xs font-bold text-slate-500">{label}</dt><dd className="mt-1">{children}</dd></div>;
}
function Highest() {
  return <span className="ml-2 inline-block max-w-full rounded-full bg-emerald-100 px-2 py-1 text-xs text-emerald-900">hoogste</span>;
}
