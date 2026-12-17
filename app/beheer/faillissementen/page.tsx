import { PortalHeader } from "@/components/portal/portal-header";
import { recentSnapshot } from "@/lib/insolvency/listings";
import { attachVehicleLots } from "@/lib/insolvency/lot-links";
import { amsterdamDay } from "@/lib/insolvency/model";
import { trackerConfig } from "@/lib/insolvency/sync";
import { formatAmsterdamDateTime } from "@/lib/time/format";
import { overview } from "./data";
import { Dashboard } from "./dashboard";
import { previewOnly } from "./preview";

export const metadata = { title: "Faillissementen | Beheer" };

export default async function TrackerPage({ searchParams }: { searchParams: Promise<{ filter?: string | string[] }> }) {
  const { cases, curators, state, live, vehicleLots } = await overview();
  const startWithVehicles = (await searchParams).filter === "voertuigen";
  const config = trackerConfig();
  const now = new Date();
  const source = live ?? recentSnapshot(state.geveild_feed, state.geveild_checked_at, now);
  const feed = source && attachVehicleLots(source, vehicleLots, amsterdamDay(now));
  const old = feed && now.getTime() - Date.parse(feed.updated) > 36 * 3600000;
  const late = state.geveild_checked_at && now.getTime() - Date.parse(state.geveild_checked_at) > 36 * 3600000;
  return <main className="portal-page"><section className="portal-panel">
    <PortalHeader area="beheer" />
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="eyebrow">Inkoop · Nederland</p>
        <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Faillissementen</h1>
        <p className="mt-2 text-sm text-slate-600">Open de bron om de kavels te bekijken. Kies <strong>Volgen</strong> om een dossier te bewaren.</p>
      </div>
      <div className="text-sm text-slate-600 sm:text-right">
        <p>Bron · <a href="https://geveild.com/faillissementen/" rel="noreferrer" target="_blank" className="font-bold text-slate-900 underline">Geveild.com</a></p>
        {feed && <p>Bijgewerkt {formatAmsterdamDateTime(feed.updated)}</p>}
      </div>
    </div>
    {previewOnly() && <p className="mb-4 rounded-xl bg-amber-100 px-4 py-3 text-sm text-amber-950">Testomgeving · De meldingen komen van Geveild.com. Dossiers en curatoren zijn voorbeelden. Opslaan staat uit.</p>}
    {(!live || old) && <p role="alert" className="mb-4 rounded-xl bg-amber-100 px-4 py-3 text-sm text-amber-950">
      {!live ? feed ? "De bron is tijdelijk onbereikbaar. Je ziet de laatste dagcontrole. Vernieuw voor je een bedrijf volgt." :
        "De bron is tijdelijk onbereikbaar. Je eigen dossiers en curatoren blijven beschikbaar." :
        "De bron is meer dan 36 uur oud. Controleer de actuele status bij het veilinghuis."}
    </p>}
    <Dashboard rows={cases} people={curators} today={amsterdamDay(now)} preview={previewOnly()} feed={feed} canFollow={!!live && !previewOnly()}
      startWithVehicles={startWithVehicles} />
    <footer className="mt-7 space-y-1 border-t border-slate-200 pt-4 text-sm text-slate-600">
      <p>Geveild.com toont een selectie van recente meldingen. Controleer voertuigen, eigendom en verkoopvoorwaarden altijd bij de curator of het veilinghuis.</p>
      {config.geveild && <p>{state.geveild_checked_at ? "Laatste dagcontrole " + formatAmsterdamDateTime(state.geveild_checked_at) : "Eerste dagcontrole gepland"} · Dagmail {config.mail ? config.vehiclesOnly ? "bij nieuwe voertuigveilingen" : "aan" : "uit"}</p>}
      {(state.geveild_failed || late || state.error_code) && <p role="alert" className="font-bold text-red-800">De automatische dagcontrole is onvolledig of verouderd. Controleer de planning en de bron.</p>}
      {config.enabled && <p>Extra bron · <a className="underline" href="https://faillissement.app/" rel="noreferrer" target="_blank">Faillissement.app</a> · {state.checked} rechtspersonen gecontroleerd · {state.pending_reports} verslagen in de wachtrij</p>}
      {state.notify_error && <p role="alert" className="text-red-800">De dagmail kon niet worden bevestigd.</p>}
    </footer>
  </section></main>;
}
