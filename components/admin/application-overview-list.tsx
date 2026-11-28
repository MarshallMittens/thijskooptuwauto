import Image from "next/image";
import Link from "next/link";
import { Eye } from "lucide-react";
import { ArchiveApplicationButton } from "@/components/admin/archive-application-button";
import { RestartAuctionButton } from "@/components/admin/restart-auction-button";
import { LicensePlate } from "@/components/public/license-plate";
import { Button } from "@/components/ui/button";
import { getApplicationStatusLabel } from "@/lib/domain/application-status";
import { formatAmsterdamDateTime } from "@/lib/time/format";

type OverviewItem = {
  id: string;
  registration: string;
  make: string | null;
  model: string | null;
  sellerName: string | null;
  status: string;
  soldAt: string | null;
  submittedAt: string | null;
  createdAt: string;
  photoCount: number;
  photoUrl: string | null;
  canRestartAuction: boolean;
};

export function ApplicationOverviewList({ items, archived, canArchive }: { items: OverviewItem[]; archived: boolean; canArchive: boolean }) {
  return <ul aria-label={archived ? "Gearchiveerde autoaanvragen" : "Autoaanvragen"} className="mt-8 min-w-0 divide-y divide-slate-200 rounded-2xl border border-slate-200">
    {items.map(item => <li key={item.id} data-testid={`application-${item.id}`} className="grid min-w-0 gap-4 p-4 md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)_minmax(0,.65fr)]">
      <div className="flex min-w-0 flex-wrap items-start gap-3">
        <div data-testid="application-thumbnail" className="w-24 shrink-0 overflow-hidden rounded-xl bg-slate-100">
          {item.photoUrl ? <Image src={item.photoUrl} alt={`${item.make ?? "Auto"} ${item.model ?? ""}`} width={240} height={160} unoptimized className="aspect-[3/2] w-full object-cover" /> : <div className="grid aspect-[3/2] place-items-center text-xs text-slate-500">Geen foto</div>}
        </div>
        <div className="min-w-0 max-w-full flex-1 basis-56">
          <Link href={`/beheer/aanvragen/${item.id}`} className="inline-block max-w-full rounded-lg focus-visible:outline-2 focus-visible:outline-orange-500"><LicensePlate registration={item.registration} /></Link>
          <p className="mt-2 font-bold [overflow-wrap:anywhere]">{item.make} {item.model}</p>
          <Button asChild size="sm" className="mt-3 min-h-11 max-w-full"><Link href={`/beheer/aanvragen/${item.id}`} aria-label={`Bekijk aanvraag ${item.registration}`}><Eye className="size-4" aria-hidden="true" />Bekijk aanvraag</Link></Button>
        </div>
      </div>
      <dl className="grid min-w-0 content-start grid-cols-2 gap-x-4 gap-y-3 text-sm">
        <Field label="Verkoper"><span className="[overflow-wrap:anywhere]">{item.sellerName ?? "—"}</span></Field>
        <Field label="Status">{item.soldAt ? <span className="inline-block max-w-full rounded-lg bg-emerald-100 px-2 py-1 font-bold text-emerald-900">Verkocht{archived ? " · Gearchiveerd" : ""}</span> : archived ? "Gearchiveerd" : getApplicationStatusLabel(item.status)}</Field>
        <Field label="Foto’s">{item.photoCount}</Field>
        <Field label="Ontvangen"><time dateTime={item.submittedAt ?? item.createdAt}>{formatAmsterdamDateTime(item.submittedAt ?? item.createdAt)}</time></Field>
      </dl>
      {!archived && <div className="flex min-w-0 flex-wrap items-start gap-2 md:col-span-2 lg:col-span-1 lg:justify-end">
        {!item.soldAt && item.canRestartAuction && <RestartAuctionButton applicationId={item.id} compact />}
        {canArchive && <ArchiveApplicationButton applicationId={item.id} registration={item.registration} />}
      </div>}
    </li>)}
  </ul>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <div className="min-w-0"><dt className="text-xs font-bold text-slate-500">{label}</dt><dd className="mt-1 [overflow-wrap:anywhere]">{children}</dd></div>;
}
