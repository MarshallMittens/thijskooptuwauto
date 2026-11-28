import Link from "next/link";
import { ApplicationOverviewList } from "@/components/admin/application-overview-list";
import { PortalHeader } from "@/components/portal/portal-header";
import { z } from "zod";

import { requireAdmin } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

const itemSchema = z.object({
  id: z.string().uuid(), reference: z.string(), status: z.string(), submittedAt: z.string().nullable(),
  createdAt: z.string(), sellerName: z.string().nullable(), registration: z.string(), make: z.string().nullable(), model: z.string().nullable(), photoCount: z.number(),
  archivedAt: z.string().nullable(), soldAt: z.string().nullable(), photoPath: z.string().nullable(), canRestartAuction: z.boolean(),
});

export default async function ApplicationsAdminPage({ searchParams }: { searchParams: Promise<{ archief?: string }> }) {
  const context = await requireAdmin();
  const archived = (await searchParams).archief === "1";
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_admin_applications");
  const parsed = z.array(itemSchema).safeParse(data);
  const items = parsed.success ? await Promise.all(parsed.data.filter(item => Boolean(item.archivedAt) === archived).map(async item => {
    const { data: signed } = item.photoPath ? await supabase.storage.from("vehicle-photos").createSignedUrl(item.photoPath, 300) : { data: null };
    return { ...item, photoUrl: signed?.signedUrl ?? null };
  })) : [];

  return <main className="portal-page"><section className="portal-panel applications-panel">
    <PortalHeader area="beheer" />
    <div className="min-w-0">
      <p className="eyebrow">Beheeromgeving</p>
      <h1 className="mt-3 text-3xl font-black tracking-[-0.05em] [overflow-wrap:anywhere] sm:text-4xl">{archived ? "Archief autoaanvragen" : "Autoaanvragen"}</h1>
      <p className="mt-3 text-slate-600">Verkopersgegevens en interne notities zijn uitsluitend hier zichtbaar.</p>
      <Link href={archived ? "/beheer/aanvragen" : "/beheer/aanvragen?archief=1"} className="mt-3 inline-block font-bold text-[#a64b00] underline">{archived ? "Terug naar overzicht" : "Bekijk archief"}</Link>
    </div>
    {error || !parsed.success ? <p className="mt-8 rounded-xl bg-red-50 p-4 text-red-800">Aanvragen konden niet veilig worden geladen.</p>
      : items.length ? <ApplicationOverviewList items={items} archived={archived} canArchive={context.staffRole === "admin"} />
      : <p className="mt-8 rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-600">{archived ? "Het archief is leeg." : "Er zijn geen autoaanvragen in dit overzicht."}</p>}
  </section></main>;
}
