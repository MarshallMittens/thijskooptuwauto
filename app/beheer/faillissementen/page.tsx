import { PortalHeader } from "@/components/portal/portal-header";
import { amsterdamDay } from "@/lib/insolvency/model";
import { trackerConfig } from "@/lib/insolvency/sync";
import { formatAmsterdamDateTime } from "@/lib/time/format";
import { overview } from "./data";
import { Dashboard } from "./dashboard";
import { previewOnly } from "./preview";

export const metadata = { title: "Faillissementen | Beheer" };

export default async function TrackerPage() {
  const { cases, curators, state } = await overview();
  const config = trackerConfig();
  const now = new Date();
  const stale = state.last_success && now.getTime() - Date.parse(state.last_success) > 36 * 3600000;
  const running = Date.parse(state.locked_until) > now.getTime();
  return <main className="portal-page"><section className="portal-panel">
    <PortalHeader area="beheer" />
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="eyebrow">Inkoop · Nederland</p>
        <h1 className="mt-2 text-4xl font-black tracking-tight">Faillissementen</h1>
        <p className="mt-2 text-sm text-slate-600">Controleer het wagenpark, leg contact met de curator en volg je bod.</p>
      </div>
      <div className="max-w-md rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600">
        <p className="font-bold text-slate-900">{!config.enabled ? "Handmatige invoer · dagcontrole uit" : running ? "Controle wordt uitgevoerd" :
          state.last_success ? "Laatst gecontroleerd op " + formatAmsterdamDateTime(state.last_success) : "Eerste dagcontrole nog niet afgerond"}</p>
        {config.enabled ? <p>{state.checked} rechtspersonen gecontroleerd · {config.full ? "Volledige verslagen" : "Verslagfragmenten"} · Dagmail {config.mail ? "aan" : "uit"}</p> :
          <p>Automatisch volgen vereist een geactiveerde bronkoppeling met passende gebruiksrechten.</p>}
        {config.enabled && (stale || state.error_code) && <p role="alert" className="font-bold text-red-800">Controle onvolledig of verouderd. Controleer de bron en planning.</p>}
        {state.pending_reports > 0 && <p className="text-amber-900">{state.pending_reports} verslagen wachten op verwerking.</p>}
        {state.notify_error && <p role="alert" className="text-red-800">De dagmail kon niet worden bevestigd.</p>}
      </div>
    </div>
    {previewOnly() && <p className="mb-5 rounded-xl bg-amber-100 px-4 py-3 text-sm font-bold text-amber-950">Testomgeving met fictieve gegevens. Je kunt filteren en dossiers openen. Opslaan en e-mailen staan uit.</p>}
    <Dashboard rows={cases} people={curators} today={amsterdamDay(now)} preview={previewOnly()} />
    <footer className="mt-7 border-t border-slate-200 pt-4 text-sm text-slate-600">
      Bron automatische signalen · <a href="https://faillissement.app/" rel="noreferrer" target="_blank" className="underline">Faillissement.app</a>.
      De sterren geven de branchepotentie aan. Een vermelding bewijst geen eigendom of beschikbaarheid.
    </footer>
  </section></main>;
}
