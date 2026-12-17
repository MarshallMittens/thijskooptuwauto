"use client";

import { useRef, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { analyse, type Analysis } from "@/lib/insolvency/analyse";
import type { Listing } from "@/lib/insolvency/geveild";
import { parseVehicleLot } from "@/lib/insolvency/lot-links";
import { canRecordBid, kinds, ownerships, relationships, stages, trackerPath, type Curator, type Dossier } from "@/lib/insolvency/model";
import { saveTracker } from "./actions";

export const input = "mt-1.5 block min-h-11 w-full min-w-0 rounded-xl border border-slate-300 bg-white px-3 py-2 text-base font-normal text-slate-950 focus:border-orange-600 focus:outline-2 focus:outline-orange-200";
export const button = "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#df7707] bg-[#f7941e] px-4 py-2 font-bold text-slate-950 transition hover:bg-orange-300 disabled:opacity-60";
export const panel = "min-w-0 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6";
const grid = "grid gap-4 text-sm font-bold text-slate-700 sm:grid-cols-2";

function SaveForm({ task, label, children, onSaved, disabled }: {
  task: string; label: string; children: ReactNode; onSaved?: () => void; disabled?: boolean;
}) {
  const [pending, start] = useTransition();
  const [status, setStatus] = useState<{ error?: string; ok?: boolean }>({});
  const requestId = useRef("");
  const router = useRouter();
  const compact = task === "follow" || task === "hideLot";
  return <form className={compact ? undefined : "mt-4"} onChange={() => setStatus({})} onSubmit={event => {
    event.preventDefault();
    if (pending || disabled) return;
    const element = event.currentTarget;
    const form = new FormData(element);
    if (task === "event") {
      requestId.current ||= crypto.randomUUID();
      form.set("request_id", requestId.current);
    }
    start(async () => {
      try {
        const result = await saveTracker(form);
        if (result.error) return setStatus({ error: result.error });
        if (result.dossier) return router.push(trackerPath + "/" + result.dossier);
        requestId.current = "";
        if (task === "curator" || task === "event") element.reset();
        onSaved?.();
        setStatus({ ok: true });
      } catch {
        setStatus({ error: "Opslaan kon niet worden bevestigd. Controleer het dossier voor je het opnieuw probeert." });
      }
    });
  }}>
    <input type="hidden" name="task" value={task} />
    <fieldset className="min-w-0" disabled={pending}>{children}</fieldset>
    <div className={"flex flex-wrap items-center gap-3" + (compact ? "" : " mt-4")}>
      <button className={task === "hideLot" ? "min-h-10 font-semibold text-slate-700 underline" : button}
        disabled={pending || disabled} type="submit">{pending ? "Bezig…" : label}</button>
      {status.error && <p role="alert" className="text-sm font-bold text-red-800">{status.error}</p>}
      {status.ok && <p role="status" className="text-sm font-bold text-emerald-800">Opgeslagen</p>}
    </div>
  </form>;
}

export function FollowForm({ url }: { url: string }) {
  return <SaveForm task="follow" label="Volgen">
    <input type="hidden" name="source_url" value={url} />
  </SaveForm>;
}

export function LotForm({ item }: { item: Listing }) {
  const [url, setUrl] = useState("");
  const lot = parseVehicleLot(url.trim());
  const linked = item.vehicleLots ?? [];
  return <details className="min-w-0 text-sm">
    <summary className="cursor-pointer py-2 font-bold text-[#9a4700]">
      {linked.length ? "Voertuigkavels beheren" : "Voertuigkavel toevoegen"}
    </summary>
    {linked.map((row, i) => <div key={row.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200">
      <a href={row.url} target="_blank" rel="noreferrer" className="font-semibold underline">{row.label} ↗</a>
      <SaveForm task="hideLot" label={linked.length > 1 ? "Kavel " + (i + 1) + " verbergen" : "Kavel verbergen"}>
        <input type="hidden" name="id" value={row.id} />
      </SaveForm>
    </div>)}
    <SaveForm task="lot" label="Kavel koppelen" disabled={!lot} onSaved={() => setUrl("")}>
      <input type="hidden" name="source_url" value={item.url} />
      <input type="hidden" name="auction_date" value={item.date} />
      <label className="block font-bold">Kavellink van Geveild.com of Troostwijk
        <input type="url" required name="lot_url" maxLength={2048} value={url} onChange={event => setUrl(event.target.value)}
          placeholder="Plak de link naar het voertuig" autoComplete="off" className={input} />
      </label>
      <p className="mt-2 text-slate-700" role="status">{lot
        ? <a href={lot.url} target="_blank" rel="noreferrer" className="font-semibold underline">Bekijk {lot.label} ↗</a>
        : url.trim() ? "Geen voertuig herkend. Gebruik de directe link naar de kavel." : "Een verborgen kavel kun je opnieuw koppelen."}</p>
      {lot && <label key={lot.url} className="mt-3 flex items-start gap-2">
        <input type="checkbox" className="mt-0.5 size-4 shrink-0" name="verified" value="yes" required />
        Ik heb gecontroleerd dat dit voertuig bij de veiling van {item.company} hoort en nog te koop staat.
      </label>}
    </SaveForm>
  </details>;
}

export function ReportCheck({ company }: { company: string }) {
  const [result, setResult] = useState<Analysis | null>(null);
  return <details className="mt-4 text-sm">
    <summary className="cursor-pointer font-bold text-[#a64b00]">Zelf een verslag controleren</summary>
    <label className="mt-3 block font-bold">Verslagtekst
      <textarea className={input} rows={4} maxLength={80000} autoComplete="off" spellCheck={false}
        placeholder="Plak een toegestane passage zonder persoonsgegevens."
        onChange={event => {
          const report = event.target.value.trim();
          setResult(report ? analyse({ name: company, report }) : null);
        }} />
    </label>
    <p className="mt-2">De tekst blijft in deze browser en wordt niet opgeslagen. Leg gecontroleerde informatie apart vast in het dossier.</p>
    <div role="status" className="mt-2 font-semibold">
      {result && (result.vehicles.length ? <>
        <p>Gevonden termen · {result.vehicles.join(", ")}</p>
        <p>Indicatie · {ownerships[result.ownershipHint]}</p>
        <p>Verkoop · {{ unknown: "Onbekend", open: "Mogelijke verkoop", sold: "Mogelijk al verkocht" }[result.saleHint]}</p>
      </> : "Geen voertuigtermen gevonden.")}
    </div>
  </details>;
}

function CuratorSelect({ people, selected }: { people: Curator[]; selected?: string | null }) {
  return <label>Curator<select className={input} name="curator_id" defaultValue={selected ?? ""}>
    <option value="">Nog onbekend</option>
    {people.map(p => <option key={p.id} value={p.id}>{p.name}{p.office && " · " + p.office}</option>)}
  </select></label>;
}

export function CuratorForm({ person }: { person?: Curator }) {
  return <SaveForm task={person ? "relationship" : "curator"} label={person ? "Relatie opslaan" : "Curator toevoegen"}>
    <div className={grid}>
      {person ? <>
        <input type="hidden" name="id" value={person.id} />
        <label>Opkoperslijst<select className={input} name="relationship" defaultValue={person.relationship}>
          {Object.entries(relationships).map(([v, text]) => <option key={v} value={v}>{text}</option>)}
        </select></label>
      </> : <label>Naam curator<input className={input} name="name" required maxLength={250} /></label>}
      <label>Kantoor<input className={input} name="office" maxLength={250} defaultValue={person?.office ?? ""} /></label>
      <label>Zakelijk e-mailadres<input className={input} name="email" type="email" maxLength={254} defaultValue={person?.email ?? ""} /></label>
      <label>Telefoon kantoor<input className={input} name="phone" type="tel" maxLength={50} defaultValue={person?.phone ?? ""} /></label>
    </div>
  </SaveForm>;
}

export function AddCase({ people, today }: { people: Curator[]; today: string }) {
  return <div className={panel}>
    <h2 className="text-xl font-black">Faillissement toevoegen</h2>
    <p className="mt-2 text-sm text-slate-600">Gebruik een gepubliceerd faillissement van een rechtspersoon. Nieuwe contacten voeg je toe onder Curatoren.</p>
    <SaveForm task="new" label="Dossier aanmaken">
      <div className={grid}>
        <label>Bedrijfsnaam<input className={input} name="company" required maxLength={250} /></label>
        <label>Vestigingsplaats<input className={input} name="city" maxLength={150} /></label>
        <label>Insolventienummer<input className={input} name="case_number" required maxLength={64} placeholder="F.00/26/123" /></label>
        <label>Datum uitspraak<input className={input} name="declared_on" type="date" required max={today} /></label>
        <label>SBI-code indien bekend<input className={input} name="sbi" placeholder="Bijv. 43.21" maxLength={8} /></label>
        <CuratorSelect people={people} />
        <label className="sm:col-span-2">Bron van de uitspraak<input className={input} type="url" name="source_url" placeholder="https://" maxLength={2048} /></label>
        <label className="sm:col-span-2">Verslagtekst voor analyse
          <textarea className={input} name="report" maxLength={80000} rows={5} placeholder="Plak hier de relevante passages uit een toegestaan verslag, zonder persoonsgegevens." />
          <span className="mt-1 block font-normal">Alleen de herkende signalen worden opgeslagen. Controleer deze altijd bij de curator.</span>
        </label>
        <label className="flex items-start gap-2 sm:col-span-2"><input className="mt-0.5 size-4 shrink-0" name="entity" value="yes" type="checkbox" required />Ik heb gecontroleerd dat dit een rechtspersoon is en dat ik de gegevens voor dit doel mag gebruiken.</label>
      </div>
    </SaveForm>
  </div>;
}

export function Review({ row, people, today }: { row: Dossier; people: Curator[]; today: string }) {
  return <SaveForm task="review" label="Beoordeling opslaan">
    <input type="hidden" name="id" value={row.id} /><input type="hidden" name="revision" value={row.revision} />
    <div className={grid}>
      {!row.case_number && <label>Insolventienummer indien bekend<input className={input} name="case_number" maxLength={64} placeholder="F.00/26/123" /></label>}
      {!row.declared_on && <label>Uitspraakdatum indien bekend<input className={input} name="declared_on" type="date" max={today} /></label>}
      <label>Fase<select className={input} name="stage" defaultValue={row.stage}>
        {Object.entries(stages).filter(([v]) => v !== "bid" || row.stage === "bid").map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select></label>
      <label>Opvolgen op<input className={input} name="follow_up" type="date" defaultValue={row.follow_up ?? ""} /></label>
      <CuratorSelect people={people} selected={row.curator_id} />
      <label>Gecontroleerd eigendom<select className={input} name="ownership" defaultValue={row.ownership}>
        {Object.entries(ownerships).map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select></label>
      <label className="sm:col-span-2">Onderbouwing eigendom<textarea className={input} name="evidence" rows={3} maxLength={2000}
        placeholder="Wanneer en door wie bevestigd? Welke voertuigen vallen in de boedel?" defaultValue={row.evidence ?? ""} /></label>
      <label className="sm:col-span-2">Link naar verkoop of veiling<input className={input} name="sale_url" type="url" maxLength={2048} defaultValue={row.sale_url ?? ""} placeholder="https://" /></label>
    </div>
  </SaveForm>;
}

export function AddEvent({ row }: { row: Dossier }) {
  const [kind, setKind] = useState("note");
  const eligible = canRecordBid(row);
  return <SaveForm task="event" label={kind === "bid" ? "Bod registreren" : "Toevoegen"}>
    <input type="hidden" name="id" value={row.id} />
    <div className={grid}>
      <label>Soort<select className={input} name="kind" value={kind} onChange={event => setKind(event.target.value)}>
        {Object.entries(kinds).map(([v, text]) => <option key={v} value={v} disabled={v === "bid" && !eligible}>{text}</option>)}
      </select></label>
      {kind === "bid" && <label>Bedrag in euro<input className={input} name="amount" inputMode="decimal" placeholder="2500,00" required maxLength={15} /></label>}
      <label className="sm:col-span-2">Toelichting<textarea className={input} name="note" maxLength={2000} required rows={3}
        placeholder={kind === "bid" ? "Op welke eigen voertuigen is geboden? Noteer de voorwaarden." : "Wat is afgesproken? Wat is de volgende stap?"} /></label>
    </div>
    <p className="mt-2 text-sm text-slate-600">{eligible ? "Alleen interne registratie. Er gaat geen bod of bericht naar de curator." : "Een bod registreren kan alleen in een open dossier met onderbouwd eigendom van de aangeboden voertuigen."}</p>
  </SaveForm>;
}
