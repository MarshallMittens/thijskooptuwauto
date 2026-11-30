import { ApplicationOverviewList } from "@/components/admin/application-overview-list";
import { PortalHeader } from "@/components/portal/portal-header";
import { PortalAutoRefresh } from "@/components/portal/portal-auto-refresh";
import { z } from "zod";

import { requireAdmin } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { loadAdminApplicationWorkflow } from "@/lib/applications/admin-overview";
import { applicationOverviewTabs, emptyApplicationWorkflow, getApplicationOverviewStage, getApplicationOverviewTab, resolveApplicationOverviewTab } from "@/lib/applications/overview";
import { loadAdminBidContacts } from "@/lib/applications/admin-bid-contacts";

const itemSchema = z.object({
  id: z.string().uuid(), reference: z.string(), status: z.string(), submittedAt: z.string().nullable(),
  createdAt: z.string(), sellerName: z.string().nullable(), registration: z.string(), make: z.string().nullable(), model: z.string().nullable(), photoCount: z.number(),
  archivedAt: z.string().nullable(), soldAt: z.string().nullable(), photoPath: z.string().nullable(), canRestartAuction: z.boolean(),
});

export default async function ApplicationsAdminPage({ searchParams }: { searchParams: Promise<{ archief?: string; tab?: string }> }) {
  const context = await requireAdmin();
  const query = await searchParams;
  const selectedTab = resolveApplicationOverviewTab(query.tab, query.archief);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_admin_applications");
  const parsed = z.array(itemSchema).safeParse(data);
  const applications = parsed.success ? parsed.data : [];
  const workflow = !error && parsed.success ? await loadAdminApplicationWorkflow(applications.map(item => item.id)) : null;
  const grouped = workflow?.ok ? applications.map(item => {
    const state = workflow.byApplication.get(item.id) ?? emptyApplicationWorkflow;
    const overviewStage = getApplicationOverviewStage(item, state, workflow.observedAt);
    const tab = getApplicationOverviewTab(item.archivedAt, overviewStage.group);
    const bidId = state.selectedBidId ?? state.highestBidId;
    return { ...item, overviewStage, tab, bidId, bidLabel: state.selectedBidId ? "Gekozen bod" : "Hoogste bod" };
  }) : [];
  const counts = Object.fromEntries(applicationOverviewTabs.map(tab => [tab.id, grouped.filter(item => item.tab === tab.id).length]));
  const visible = grouped.filter(item => item.tab === selectedTab);
  const bidContacts = await loadAdminBidContacts(visible.flatMap(item => item.bidId ? [item.bidId] : []));
  const items = await Promise.all(visible.map(async item => {
    const { data: signed } = item.photoPath ? await supabase.storage.from("vehicle-photos").createSignedUrl(item.photoPath, 300) : { data: null };
    const contact = item.bidId ? bidContacts.byBid.get(item.bidId) : undefined;
    return { ...item, photoUrl: signed?.signedUrl ?? null, bidSummary: contact ? { companyName: contact.companyName, amountCents: contact.amountCents, label: item.bidLabel } : null, bidUnavailable: Boolean(item.bidId && !contact) };
  }));

  return <main className="portal-page"><section className="portal-panel applications-panel">
    <PortalHeader area="beheer" />
    <PortalAutoRefresh />
    <div className="min-w-0">
      <p className="eyebrow">Beheeromgeving</p>
      <h1 className="mt-3 text-3xl font-black tracking-[-0.05em] [overflow-wrap:anywhere] sm:text-4xl">Autoaanvragen</h1>
      <p className="mt-3 text-slate-600">Verkopersgegevens en interne notities zijn uitsluitend hier zichtbaar.</p>
      <p className="mt-2 text-sm text-slate-600">Kies een status om alleen de bijbehorende dossiers te zien. Afgeronde biedrondes met een bod vind je bij In afhandeling.</p>
    </div>
    {error || !parsed.success || !workflow?.ok ? <p className="mt-8 rounded-xl bg-red-50 p-4 text-red-800">Aanvragen konden niet veilig worden geladen.</p>
      : <ApplicationOverviewList items={items} selectedTab={selectedTab} counts={counts} canArchive={context.staffRole === "admin"} />}
  </section></main>;
}
