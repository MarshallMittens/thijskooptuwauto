import Link from "next/link";
import { DealerActivityProvider, DealerActivityCell, type DealerActivity } from "@/components/admin/dealer-activity";
import { PortalHeader } from "@/components/portal/portal-header";
import { CompanyStatusControls } from "@/components/admin/company-status-controls";
import { requireAdmin } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

export const metadata = { robots: { index: false, follow: false } };

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const context = await requireAdmin();
  const requestedStatus = (await searchParams).status;
  const selectedStatus = requestedStatus === "approved" || requestedStatus === "blocked" ? requestedStatus : "pending";
  const supabase = await createClient();
  const { data: companies, error } = await supabase
    .from("companies")
    .select("id, legal_name, trade_name, kvk_number, status, email, phone, created_at")
    .order("created_at", { ascending: false });
  const activity=await supabase.rpc("get_admin_dealer_activity");
  const activityRows:DealerActivity=activity.error?[]:activity.data??[];
  const pendingCount = companies?.filter((company) => company.status === "pending").length ?? 0;
  const approvedCount = companies?.filter((company) => company.status === "approved").length ?? 0;
  const visibleCompanies = companies?.filter((company) => company.status === selectedStatus) ?? [];

  return (
    <main className="portal-page">
      <section className="portal-panel max-w-6xl">
        <PortalHeader area="beheer" />
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="eyebrow">Beheeromgeving</p>
            <h1 className="mt-3 text-4xl font-black tracking-[-0.05em]">Autobedrijven</h1>
            <p className="mt-3 leading-7 text-slate-600">Keur nieuwe dealers goed of weiger hun aanmelding. Een goedgekeurde dealer kan direct als koper deelnemen. Afgehandelde aanmeldingen verdwijnen meteen uit de wachtlijst.</p>
          </div>
        </div>

        {context.staffRole === "admin" && <div className="mt-6"><Link href="/beheer/reviewmails" className="inline-flex min-h-11 items-center rounded-lg border border-orange-300 bg-orange-50 px-4 py-2 font-bold text-[#a64b00]">Google-reviewmails testen</Link></div>}
        <div className="mt-6 inline-flex rounded-full bg-emerald-50 px-3 py-1 text-sm font-bold text-emerald-800">
          Ingelogd · rol {context.staffRole}
        </div>

        {!error ? <div className="mt-6 grid gap-3 sm:grid-cols-3"><div className="rounded-xl border border-slate-200 bg-slate-50 p-4"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">Wacht op controle</p><p className="mt-1 text-2xl font-black">{pendingCount}</p></div><div className="rounded-xl border border-slate-200 bg-slate-50 p-4"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">Goedgekeurd</p><p className="mt-1 text-2xl font-black">{approvedCount}</p></div><div className="rounded-xl border border-slate-200 bg-slate-50 p-4"><p className="text-xs font-bold uppercase tracking-wide text-slate-500">Totaal aangemeld</p><p className="mt-1 text-2xl font-black">{companies?.length ?? 0}</p></div></div> : null}

        <nav aria-label="Bedrijfsstatus" className="mt-6 flex flex-wrap gap-2">
          {([
            ["pending", "Wacht op controle", "/beheer"],
            ["approved", "Goedgekeurd", "/beheer?status=approved"],
            ["blocked", "Geweigerd / geblokkeerd", "/beheer?status=blocked"],
          ] as const).map(([value, label, href]) => <Link key={value} href={href} aria-current={selectedStatus === value ? "page" : undefined} className={`inline-flex min-h-11 items-center rounded-lg border px-4 py-2 text-sm font-bold ${selectedStatus === value ? "border-orange-400 bg-orange-100 text-slate-950" : "border-slate-300 text-slate-700 hover:bg-slate-50"}`}>{label}</Link>)}
        </nav>

        {error ? (
          <p className="mt-8 rounded-xl bg-red-50 p-4 text-red-800">Bedrijven konden niet veilig worden geladen.</p>
        ) : visibleCompanies.length ? (
          <DealerActivityProvider initial={activityRows} unavailable={Boolean(activity.error)}><p className="mt-6 text-sm text-slate-600">Online betekent actief in het dealerportaal in de afgelopen 2 minuten. Dit overzicht ververst elke 30 seconden.</p><div className="portal-table mt-8 overflow-x-auto rounded-2xl border border-slate-200">
            <table role="table" aria-label="Autobedrijven" className="w-full min-w-[760px] text-left text-sm">
              <thead className="bg-slate-50 text-slate-600">
                <tr><th className="p-4">Bedrijf</th><th className="p-4">KvK</th><th className="p-4">Contact</th><th className="p-4">Toegang</th><th className="p-4">Activiteit</th><th className="p-4">Actie</th></tr>
              </thead>
              <tbody>
                {visibleCompanies.map((company) => (
                  <tr className="border-t border-slate-200" key={company.id}>
                    <td data-label="Bedrijf" className="p-4"><strong>{company.trade_name || company.legal_name}</strong><span className="mt-1 block text-slate-500">{company.legal_name}</span></td>
                    <td data-label="KvK" className="p-4 font-mono">{company.kvk_number}</td>
                    <td data-label="Contact" className="p-4">{company.email}<span className="mt-1 block text-slate-500">{company.phone}</span></td>
                    <td data-label="Toegang" className="p-4 font-bold">{company.status === "approved" ? "Goedgekeurd" : company.status === "blocked" ? "Geweigerd / geblokkeerd" : "Wacht op controle"}</td>
                    <td data-label="Activiteit" className="p-4"><DealerActivityCell companyId={company.id} /></td>
                    <td data-label="Actie" className="border-l border-slate-200 p-4">
                      {context.staffRole === "admin" ? <CompanyStatusControls companyId={company.id} companyName={company.trade_name || company.legal_name} status={company.status} /> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div></DealerActivityProvider>
        ) : (
          <div className="mt-8 rounded-2xl border border-dashed border-slate-300 p-10 text-center text-slate-600">{selectedStatus === "pending" ? "Geen aanmeldingen die op controle wachten." : selectedStatus === "approved" ? "Nog geen goedgekeurde dealers." : "Geen geweigerde of geblokkeerde dealers."}</div>
        )}
      </section>
    </main>
  );
}
