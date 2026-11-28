import Image from "next/image";
import Link from "next/link";
import { Eye } from "lucide-react";
import { ArchiveApplicationButton } from "@/components/admin/archive-application-button";
import { RestartAuctionButton } from "@/components/admin/restart-auction-button";
import { LicensePlate } from "@/components/public/license-plate";
import { Button } from "@/components/ui/button";
import { getApplicationStatusLabel } from "@/lib/domain/application-status";
import { formatAmsterdamDateTime } from "@/lib/time/format";
import { applicationOverviewGroups, type ApplicationOverviewGroup } from "@/lib/applications/overview";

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
  overviewStage: { group: ApplicationOverviewGroup; label: string };
};

const badgeColors: Record<ApplicationOverviewGroup, string> = {
  new: "bg-blue-50 text-blue-900",
  auction: "bg-orange-50 text-orange-900",
  sold: "bg-emerald-50 text-emerald-900",
  not_sold: "bg-slate-100 text-slate-700",
};

export function ApplicationOverviewList({ items, archived, canArchive }: { items: OverviewItem[]; archived: boolean; canArchive: boolean }) {
  return <div className="mt-8 min-w-0 space-y-8">
    {applicationOverviewGroups.map(group => {
      const groupItems = items.filter(item => item.overviewStage.group === group.id);
      return <section key={group.id} aria-labelledby={`applications-${group.id}-title`}>
        <header className="flex flex-wrap items-center gap-3"><h2 id={`applications-${group.id}-title`} className="text-2xl font-black">{group.label}</h2><span className={`rounded-full px-3 py-1 text-sm font-bold ${badgeColors[group.id]}`} aria-label={`${groupItems.length} ${groupItems.length === 1 ? "auto" : "auto’s"}`}>{groupItems.length}</span></header>
        {groupItems.length ? <ul aria-label={group.label} className="mt-4 grid min-w-0 gap-4 lg:grid-cols-2 xl:grid-cols-3">
          {groupItems.map(item => <li key={item.id} data-testid={`application-${item.id}`} className="flex min-w-0 flex-col rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div data-testid="application-thumbnail" className="rounded-t-2xl bg-slate-100">
              {item.photoUrl ? <Image src={item.photoUrl} alt={`${item.make ?? "Auto"} ${item.model ?? ""}`} width={900} height={600} unoptimized className="aspect-[3/2] w-full rounded-t-2xl object-cover" /> : <div className="grid aspect-[3/2] place-items-center text-sm text-slate-500">Geen foto</div>}
            </div>
            <div className="flex min-w-0 flex-1 flex-col p-4 sm:p-5">
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
                <Link href={`/beheer/aanvragen/${item.id}`} className="inline-flex min-h-11 max-w-full items-center rounded-lg focus-visible:outline-2 focus-visible:outline-orange-500"><LicensePlate registration={item.registration} /></Link>
                <span className={`max-w-full rounded-xl px-3 py-1 text-xs font-bold [overflow-wrap:anywhere] ${badgeColors[group.id]}`}>{group.id === "new" ? getApplicationStatusLabel(item.status) : item.overviewStage.label}{archived ? " · Gearchiveerd" : ""}</span>
              </div>
              <h3 className="mt-2 text-xl font-black [overflow-wrap:anywhere]">{item.make} {item.model}</h3>
              <dl className="mb-5 mt-4 grid min-w-0 grid-cols-2 gap-x-4 gap-y-3 text-sm">
                <Field label="Verkoper">{item.sellerName ?? "—"}</Field>
                <Field label="Foto’s">{item.photoCount}</Field>
                <Field label="Ontvangen" wide><time dateTime={item.submittedAt ?? item.createdAt}>{formatAmsterdamDateTime(item.submittedAt ?? item.createdAt)}</time></Field>
              </dl>
              <footer className="mt-auto flex min-w-0 flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                <Button asChild size="sm" className="min-h-11 max-w-full"><Link href={`/beheer/aanvragen/${item.id}`} aria-label={`Bekijk aanvraag ${item.registration}`}><Eye className="size-4" aria-hidden="true" />Bekijk aanvraag</Link></Button>
                {!archived && <div className="flex min-w-0 flex-wrap items-center gap-2">
                  {group.id !== "sold" && !item.soldAt && item.canRestartAuction && <RestartAuctionButton applicationId={item.id} compact />}
                  {canArchive && <ArchiveApplicationButton applicationId={item.id} registration={item.registration} />}
                </div>}
              </footer>
            </div>
          </li>)}
        </ul> : <p className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/50 p-4 text-sm text-slate-500">Geen auto’s in deze categorie.</p>}
      </section>;
    })}
  </div>;
}

function Field({ label, wide = false, children }: { label: string; wide?: boolean; children: React.ReactNode }) {
  return <div className={`min-w-0 ${wide ? "col-span-2" : ""}`}><dt className="text-slate-500">{label}</dt><dd className="mt-1 font-bold [overflow-wrap:anywhere]">{children}</dd></div>;
}
