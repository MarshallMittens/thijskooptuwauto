"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, Bell, CalendarDays, CarFront, ChevronDown, Plus, Search, Users } from "lucide-react";
import { active, ownerships, promising, relationships, stages, trackerPath, type Curator, type Overview } from "@/lib/insolvency/model";
import { AddCase, button, CuratorForm, input, panel } from "./forms";

function date(day: string) { return day.split("-").reverse().join("-"); }
const chip = "inline-flex rounded-lg px-2.5 py-1 text-xs font-bold";
const tab = "inline-flex min-h-11 items-center gap-2 rounded-xl border px-4 py-2 text-sm font-bold";
const tone = (on: boolean) => on ? " border-slate-950 bg-slate-950 text-white" : " border-slate-200 bg-white text-slate-700 hover:bg-slate-50";
const filters = { open: "Lopend", fresh: "Nieuw", sale: "Mogelijke verkoop", due: "Opvolgen", archived: "Afgerond", all: "Alle dossiers" };

export function Dashboard({ rows, people, today, preview }: { rows: Overview[]; people: Curator[]; today: string; preview: boolean }) {
  const [view, setView] = useState<"cases" | "people" | "add">("cases");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<keyof typeof filters>("open");
  const [sector, setSector] = useState("");
  const [limit, setLimit] = useState(30);
  const contacts = new Map(people.map(person => [person.id, person]));
  const sectors = [...new Set(rows.flatMap(r => r.sector ? [r.sector] : []))].sort();
  const due = (r: Overview) => active(r) && !!r.follow_up && r.follow_up <= today;
  const fresh = (r: Overview) => promising(r) && !r.seen_at;
  const sale = (r: Overview) => promising(r) && r.sale_hint === "open";
  const terms = query.toLowerCase().trim().split(/\s+/);
  const matches = (values: (string | null | undefined)[]) => {
    const haystack = values.join(" ").toLowerCase();
    return terms.every(t => haystack.includes(t));
  };
  const filterRows = { open: active, fresh, sale, due, archived: (r: Overview) => !active(r), all: () => true };
  const shown = rows.filter(r => filterRows[filter](r) && (!sector || r.sector === sector)
    && matches([r.company, r.city, r.case_number, r.sector, ...r.vehicles, contacts.get(r.curator_id ?? "")?.name]));
  if (filter === "due") shown.sort((a, b) => a.follow_up!.localeCompare(b.follow_up!));
  const persons = people.filter(p => matches([p.name, p.office, p.email, relationships[p.relationship]]));
  function switchView(newView: typeof view, selection: keyof typeof filters = "open") {
    setView(newView); setFilter(selection); setSector(""); setQuery(""); setLimit(30);
  }
  return <>
    <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
      {([
        ["fresh", "Nieuwe signalen", rows.filter(fresh).length, Bell],
        ["sale", "Mogelijke verkoop", rows.filter(sale).length, CarFront],
        ["due", "Nu opvolgen", rows.filter(due).length, CalendarDays],
        ["people", "Op opkoperslijst", people.filter(p => p.relationship === "listed").length, Users],
      ] as const).map(([key, title, count, Icon]) =>
        <button key={key} type="button" className={"rounded-2xl border p-4 text-left transition hover:border-orange-400 " +
          (view === "cases" && key === filter || view === key ? "border-orange-400 bg-orange-50" : "border-slate-200 bg-slate-50")}
          onClick={() => key === "people" ? switchView("people") : switchView("cases", key)}>
          <span className="flex items-center justify-between gap-2"><strong className="text-3xl font-black tabular-nums">{count}</strong>
            <Icon className="size-5 shrink-0 text-[#ad5100]" aria-hidden="true" /></span>
          <span className="mt-1 block text-sm font-semibold text-slate-600">{title}</span>
        </button>)}
    </div>
    <div className="mb-4 flex flex-wrap gap-2">
      <button className={tab + tone(view === "cases")} onClick={() => switchView("cases")}>Dossiers</button>
      <button className={tab + tone(view === "people")} onClick={() => switchView("people")}>Curatoren ({people.length})</button>
      <button className={button + " text-sm sm:ml-auto"} onClick={() => switchView("add")}><Plus className="size-4" aria-hidden="true" />Dossier toevoegen</button>
    </div>
    {view === "add" ? <fieldset disabled={preview} className="min-w-0"><AddCase people={people} today={today} /></fieldset> : <>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <label className="relative min-w-0 grow basis-64">
          <Search className="absolute bottom-3 left-3 size-5 text-slate-500" aria-hidden="true" />
          <input type="search" aria-label="Zoeken" value={query} className={input + " pl-10"} onChange={e => { setQuery(e.target.value); setLimit(30); }}
            placeholder={view === "people" ? "Naam of kantoor" : "Bedrijf, plaats, zaaknummer of curator"} />
        </label>
        {view === "cases" && <>
          <select aria-label="Selectie" className={input + " flex-1 basis-44"} value={filter}
            onChange={e => { setFilter(e.target.value as keyof typeof filters); setLimit(30); }}>
            {Object.entries(filters).map(([v, text]) => <option value={v} key={v}>{text}</option>)}
          </select>
          <select aria-label="Branche" className={input + " flex-1 basis-48"} value={sector} onChange={e => { setSector(e.target.value); setLimit(30); }}>
            <option value="">Alle branches</option>{sectors.map(s => <option key={s}>{s}</option>)}
          </select>
        </>}
      </div>
      {view === "cases" ? <>
        <p className="mb-3 text-sm text-slate-600" role="status">{shown.length} dossiers · {filter === "due" ? "Oudste opvolgdatum eerst" : "Hoogste wagenparkpotentie eerst"}</p>
        <div className="grid gap-3">
          {shown.slice(0, limit).map(row => {
            const curator = contacts.get(row.curator_id ?? "");
            const hint = row.ownership !== "unknown" ? ownerships[row.ownership] : row.ownership_hint === "unknown" ? "Eigendom onbekend" : "Indicatie · " + ownerships[row.ownership_hint];
            return <Link key={row.id} href={trackerPath + "/" + row.id} prefetch={false}
              className="grid items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-sm transition hover:border-orange-400 hover:shadow-sm sm:grid-cols-2 lg:grid-cols-[1.4fr_1.2fr_1fr_0.85fr_auto] lg:gap-5 lg:p-5">
              <div className="min-w-0">
                <div className="flex items-start gap-2">
                  {fresh(row) && <span className="mt-2 size-2 shrink-0 rounded-full bg-orange-500" aria-label="Nieuw signaal" />}
                  <h3 className="text-lg font-extrabold leading-tight">{row.company}</h3>
                </div>
                <p className="mt-1 text-slate-600">{[row.city, date(row.declared_on), row.case_number].filter(Boolean).join(" · ")}</p>
                {row.sector && <p className="mt-1 font-semibold">{row.sector} <span className="whitespace-nowrap text-[#ab5000]" aria-label={row.stars + " van 5 sterren"}>{"★".repeat(row.stars)}</span></p>}
              </div>
              <div>
                <span className={chip + (sale(row) ? " bg-emerald-100 text-emerald-900" : " bg-slate-100 text-slate-700")}>
                  {row.sale_hint === "sold" ? "Mogelijk al verkocht" : sale(row) ? "Verkoopsignaal" : row.vehicles.length ? "Voertuigen genoemd" : "Geen voertuigmelding"}
                </span>
                {row.vehicles.length > 0 && <p className="mt-1.5 font-semibold">{row.vehicles.join(", ")}</p>}
                <p className="mt-1 text-slate-600">{hint}</p>
              </div>
              <div><p className="text-xs font-bold uppercase tracking-wide text-slate-500">Curator</p>
                <p className="mt-1 font-bold">{curator?.name ?? "Nog onbekend"}</p>
                {curator && <p className={curator.relationship === "declined" ? "font-bold text-red-800" : "text-slate-600"}>{relationships[curator.relationship]}</p>}
              </div>
              <div><span className={chip + " bg-orange-50 text-amber-950"}>{row.terminated_on ? "Niet meer actief" : stages[row.stage]}</span>
                {row.follow_up && active(row) && <p className={"mt-2 " + (due(row) ? "font-bold text-red-800" : "text-slate-600")}>Opvolgen {date(row.follow_up)}</p>}
              </div>
              <ArrowUpRight aria-hidden="true" className="hidden size-5 text-[#a64b00] lg:block" />
            </Link>;
          })}
          {!shown.length && <div className={panel + " text-center text-slate-600"}>{rows.length ? "Geen dossiers binnen deze selectie." : "Nog geen dossiers. Voeg een faillissement toe of wacht op de eerste dagcontrole."}</div>}
        </div>
      </> : <div className="grid gap-3">
        <details className={panel}>
          <summary className="cursor-pointer font-bold text-[#a64b00]">Curator toevoegen</summary>
          <fieldset className="min-w-0" disabled={preview}><CuratorForm /></fieldset>
        </details>
        {persons.slice(0, limit).map(p => {
          const linked = rows.filter(r => r.curator_id === p.id);
          return <details key={p.id} className={panel}>
            <summary className="flex cursor-pointer flex-wrap items-center gap-3">
              <strong>{p.name}</strong><span className="text-sm text-slate-600">{p.office} · {linked.length} dossiers</span>
              <span className={chip + " sm:ml-auto " + (p.relationship === "declined" ? "bg-red-100 text-red-900" : "bg-slate-100")}>{relationships[p.relationship]}</span>
              <ChevronDown aria-hidden="true" className="size-4" />
            </summary>
            <fieldset disabled={preview} className="min-w-0"><CuratorForm person={p} /></fieldset>
            <div className="mt-5 flex flex-wrap gap-3">{linked.map(r => <Link className="font-bold text-[#a64b00] underline" prefetch={false} key={r.id} href={trackerPath + "/" + r.id}>{r.company}</Link>)}</div>
          </details>;
        })}
        {!persons.length && <p className="p-4 text-center text-slate-600">Geen curatoren gevonden.</p>}
      </div>}
      {limit < (view === "cases" ? shown.length : persons.length) && <button className={tab + tone(false) + " mt-4"} onClick={() => setLimit(limit + 30)}>Meer tonen</button>}
    </>}
  </>;
}
