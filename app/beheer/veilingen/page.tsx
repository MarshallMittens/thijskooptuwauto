import Link from "next/link";
import { z } from "zod";

import { PortalHeader } from "@/components/portal/portal-header";
import { PortalAutoRefresh } from "@/components/portal/portal-auto-refresh";
import { ArchiveApplicationButton } from "@/components/admin/archive-application-button";
import { requireAdmin } from "@/lib/auth/dal";
import { formatEuroCents } from "@/lib/bids/amount";
import { createClient } from "@/lib/supabase/server";
import { formatAmsterdamDateTime } from "@/lib/time/format";

export const metadata = { robots: { index: false, follow: false } };

const auctionSchema = z.array(z.object({
  applicationId: z.string().uuid(),
  listingId: z.string().uuid(),
  roundId: z.string().uuid(),
  registration: z.string(),
  make: z.string().nullable(),
  model: z.string().nullable(),
  startsAt: z.string(),
  endsAt: z.string(),
  bidCount: z.number(),
  highestBidCents: z.number().nullable(),
  bidderCompanies: z.array(z.string()),
}));

export default async function ActiveAuctionsPage() {
  const context = await requireAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_admin_active_auctions");
  const parsed = auctionSchema.safeParse(data);

  return <main className="portal-page"><section className="portal-panel max-w-6xl">
    <PortalHeader area="beheer" />
    <PortalAutoRefresh />
    <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="eyebrow">Beheeromgeving</p><h1 className="mt-3 text-4xl font-black tracking-[-0.05em]">Lopende veilingen</h1><p className="mt-3 max-w-3xl text-slate-600">Alle actieve biedrondes in één overzicht. Alleen beheer ziet welke bedrijven hebben geboden; dealers blijven onderling anoniem.</p><Link href="/beheer/aanvragen?tab=follow_up" className="mt-3 inline-flex font-bold text-[#a64b00] underline">Bekijk dossiers in afhandeling</Link></div></div>
    {error || !parsed.success ? <p className="mt-8 rounded-xl bg-red-50 p-4 text-red-800">De lopende veilingen konden niet veilig worden geladen.</p> : parsed.data.length ? <div className="portal-table mt-8 overflow-x-auto rounded-2xl border border-slate-200"><table role="table" aria-label="Lopende veilingen" className="w-full min-w-[900px] text-left text-sm"><thead className="bg-slate-50 text-slate-600"><tr><th className="p-4">Auto</th><th className="p-4">Eindtijd</th><th className="p-4">Hoogste bod</th><th className="p-4">Biedingen</th><th className="p-4">Bedrijven die boden</th><th className="p-4">Dossier</th><th className="p-4">Archiveren</th></tr></thead><tbody>{parsed.data.map((auction) => <tr key={auction.roundId} className="border-t border-slate-200"><td data-label="Auto" className="p-4"><strong>{auction.registration}</strong><span className="block text-slate-500">{auction.make} {auction.model}</span></td><td data-label="Eindtijd" className="p-4">{formatAmsterdamDateTime(auction.endsAt)}</td><td data-label="Hoogste bod" className="p-4 font-black text-[#a64b00]">{auction.highestBidCents === null ? "Nog geen bod" : formatEuroCents(auction.highestBidCents)}</td><td data-label="Biedingen" className="p-4">{auction.bidCount}</td><td data-label="Bedrijven die boden" className="p-4">{auction.bidderCompanies.length ? auction.bidderCompanies.join(", ") : "Nog geen bieders"}</td><td data-label="Dossier" className="p-4"><Link href={`/beheer/aanvragen/${auction.applicationId}?tab=auction`} className="font-bold text-[#a64b00] underline">Open aanvraag</Link></td><td data-label="Archiveren" className="p-4">{context.staffRole === "admin" && <ArchiveApplicationButton applicationId={auction.applicationId} registration={auction.registration} />}</td></tr>)}</tbody></table></div> : <p className="mt-8 rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-600">Er lopen op dit moment geen veilingen. Bekijk afgesloten rondes en aanvragen in <Link href="/beheer/aanvragen?tab=follow_up" className="font-bold text-[#a64b00] underline">In afhandeling</Link>.</p>}
  </section></main>;
}
