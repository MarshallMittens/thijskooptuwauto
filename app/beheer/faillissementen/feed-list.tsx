"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowUpRight, RefreshCw, Search } from "lucide-react";
import type { Feed } from "@/lib/insolvency/geveild";
import { listingRows, selectListings, selections, type Selection } from "@/lib/insolvency/listings";
import { trackerPath, type Overview } from "@/lib/insolvency/model";
import { FollowForm, LotForm, input, panel } from "./forms";

const chip = "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-bold";
const neutral = " border-slate-200 bg-white text-slate-700 hover:bg-slate-50";
const statuses = {
  running: ["Veiling loopt", "bg-emerald-100 text-emerald-900"],
  declared: ["Uitgesproken", "bg-sky-100 text-sky-900"],
  ended: ["Afgelopen", "bg-slate-100 text-slate-700"],
};

export function FeedList({ feed, rows, today, canFollow, startWithVehicles }: {
  feed: Feed | null; rows: Overview[]; today: string; canFollow: boolean; startWithVehicles: boolean;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const entries = listingRows(feed?.items ?? [], today);
  const [filter, setFilter] = useState<Selection>(startWithVehicles ? "vehicles" : entries.some(r => r.priority) ? "priority" : "all");
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(20);
  const following = new Map(rows.filter(r => r.source_url).map(r => [r.source_url, r.id]));
  const terms = query.toLowerCase().replaceAll("-", " ").trim().split(/\s+/);
  const matching = entries.filter(({ item, reason }) => {
    const text = [item.company, item.city, item.province, item.house, item.branch, item.category, reason,
      ...(item.vehicleLots ?? []).map(lot => lot.label)].join(" ").toLowerCase().replaceAll("-", " ");
    return terms.every(t => text.includes(t));
  });
  const selected = (key: Selection) => selectListings(matching, key);
  const shown = selected(filter);
  const otherCount = filter === "vehicles" ? selected("running").length - shown.length : 0;
  function choose(key: Selection) { setFilter(key); setLimit(20); }

  return <>
    <div className="mb-4 flex items-end gap-2">
      <label className="relative min-w-0 grow">
        <Search className="absolute bottom-3 left-3 size-5 text-slate-500" aria-hidden="true" />
        <input type="search" aria-label="Zoek in meldingen" value={query} className={input + " pl-10"}
          placeholder="Bedrijf, plaats, voertuig of veilinghuis" onChange={e => { setQuery(e.target.value); setLimit(20); }} />
      </label>
      <button type="button" className={chip + neutral + " min-h-11 disabled:opacity-60"} disabled={pending}
        aria-label="Vernieuw meldingen" onClick={() => start(() => router.refresh())}>
        <RefreshCw className={"size-4 " + (pending ? "animate-spin" : "")} aria-hidden="true" />
        <span className="hidden sm:inline">{pending ? "Ophalen…" : "Vernieuwen"}</span>
      </button>
    </div>
    {feed && <div className="flex flex-wrap gap-2" role="group" aria-label="Meldingen filteren">
      {(Object.keys(selections) as Selection[]).map(key =>
        <button type="button" key={key} aria-pressed={filter === key} onClick={() => choose(key)}
          className={chip + (key === filter ? " border-orange-400 bg-orange-50 text-amber-950" : neutral)}>
          {selections[key]} <span className="tabular-nums">{selected(key).length}</span>
        </button>)}
    </div>}
    <p className="my-3 text-sm text-slate-600" role="status">
      {pending ? "Meldingen worden opgehaald…" : filter === "priority"
        ? "Geselecteerd op bedrijfsnaam en rubriek. Lopende veilingen staan bovenaan. Een wagenpark is nog niet bevestigd."
        : filter === "vehicles"
          ? "Lopende veilingen uit de voertuigrubriek én gemengde veilingen met een gevonden voertuigkavel. De bron toont niet alle kavels."
          : shown.length + " meldingen · De veilingdatum is geen bevestigde bieddeadline."}
    </p>
    <div className="grid gap-3" aria-busy={pending}>
      {shown.slice(0, limit).map(({ item, status, reason }) => {
        const [label, tone] = statuses[status];
        const id = following.get(item.url);
        const auction = status !== "declared";
        const detail = [item.house, item.lots ? item.lots + (item.lots === 1 ? " kavel" : " kavels") : ""].filter(Boolean).join(" · ");
        return <article key={item.url} className="grid min-w-0 items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-sm sm:grid-cols-2 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_auto] lg:gap-6 lg:p-5">
          <div className="min-w-0">
            <h2 className="text-lg font-extrabold leading-tight wrap-anywhere">{item.company}</h2>
            <p className="mt-1 text-slate-600">{[item.city, item.province].filter(Boolean).join(" · ") || "Nederland"}</p>
            {reason ? <p className="mt-1 font-bold text-[#9a4700]">{reason}</p> :
              item.category && <p className="mt-1 capitalize text-slate-600">{item.category.replaceAll("-", " ")}</p>}
            {item.vehicleLots?.map((lot, index, links) =>
              <a key={lot.id} href={lot.url} target="_blank" rel="noreferrer" className="mt-1 flex min-h-9 items-center gap-1 font-bold text-emerald-800 underline underline-offset-4">
                {lot.label}{links.length > 1 ? " (" + (index + 1) + ")" : ""} <ArrowUpRight className="size-4 shrink-0" aria-hidden="true" />
              </a>)}
          </div>
          <div>
            <span className={"inline-flex rounded-lg px-2.5 py-1 text-xs font-bold " + tone}>{label}</span>
            <p className="mt-1.5 font-semibold">{auction ? "Veilingdatum" : "Uitspraak"} <time dateTime={item.date}>{item.date.split("-").reverse().join("-")}</time></p>
            <p className="mt-1 text-slate-600">{auction ? detail || "Bekijk de kavels bij de bron" : "Nog geen veiling gemeld"}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-1 lg:max-w-64 lg:justify-end">
            <a href={item.url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1 font-bold text-slate-800 underline underline-offset-4">
              {auction ? "Veiling" : "Bron"}<ArrowUpRight className="size-4" aria-hidden="true" /><span className="sr-only"> van {item.company} op Geveild.com</span>
            </a>
            {id ? <Link prefetch={false} href={trackerPath + "/" + id} className={chip + neutral}>Open dossier</Link> :
              status !== "ended" && <fieldset className="min-w-0" disabled={!canFollow} aria-label={"Volg " + item.company}><FollowForm url={item.url} /></fieldset>}
          </div>
          {status === "running" && canFollow && <div className="min-w-0 sm:col-span-2 lg:col-span-3"><LotForm item={item} /></div>}
        </article>;
      })}
      {!shown.length && <div className={panel + " text-center text-slate-600"}>
        <p>{!feed ? "Geen actuele gegevens beschikbaar." : filter === "vehicles"
          ? query.trim() ? "Geen voertuigveilingen gevonden voor deze zoekopdracht." : "Er zijn momenteel geen lopende voertuigveilingen in dit overzicht."
          : "Geen meldingen binnen deze selectie."}</p>
        {feed && <button className="mt-2 min-h-11 font-bold text-[#9a4700] underline"
          onClick={() => { choose(filter === "vehicles" ? "running" : "all"); setQuery(""); }}>
          {filter === "vehicles" ? "Alle lopende veilingen bekijken" : "Alle meldingen bekijken"}
        </button>}
      </div>}
    </div>
    {limit < shown.length && <button className={chip + neutral + " mt-4"} onClick={() => setLimit(limit + 20)}>Meer meldingen tonen</button>}
    {otherCount > 0 && shown.length > 0 && <div className="mt-4 rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
      <p>Ook tussen andere kavels kunnen voertuigen staan. Controleer de veiling en voeg een voertuig toe met de kavellink.</p>
      <button type="button" className="mt-1 min-h-10 font-bold text-[#9a4700] underline" onClick={() => choose("running")}>
        Alle lopende veilingen bekijken ({selected("running").length})
      </button>
    </div>}
  </>;
}
