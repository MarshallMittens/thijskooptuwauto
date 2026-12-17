import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { PortalHeader } from "@/components/portal/portal-header";
import { formatEuroCents } from "@/lib/bids/amount";
import { amsterdamDay, kinds, ownerships, relationships, secureLink, stages, trackerPath } from "@/lib/insolvency/model";
import { formatAmsterdamDateTime } from "@/lib/time/format";
import { dossier } from "../data";
import { AddEvent, CuratorForm, ReportCheck, Review, panel } from "../forms";
import { previewOnly } from "../preview";

export const metadata = { title: "Faillissementsdossier | Beheer" };
const link = "font-bold text-[#a64b00] underline underline-offset-4";
const title = "text-xl font-black tracking-tight";

export default async function DossierPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) notFound();
  const { row, curators, events } = await dossier(id);
  if (!row) notFound();
  const person = curators.find(p => p.id === row.curator_id);
  const source = secureLink(row.source_url);
  const geveild = source?.startsWith("https://geveild.com/faillissement/");
  const sale = secureLink(row.sale_url);
  const demo = previewOnly();
  return <main className="portal-page"><section className="portal-panel">
    <PortalHeader area="beheer" />
    <Link href={trackerPath} className={link}>← Alle faillissementen</Link>
    {demo && <p className="mt-4 rounded-xl bg-amber-100 px-4 py-3 text-sm font-bold text-amber-950">Fictief voorbeelddossier · alleen-lezen</p>}
    <div className="my-6 flex flex-wrap items-start justify-between gap-4">
      <div>
        <p className="eyebrow">{row.case_number ?? "Insolventienummer onbekend"} · {row.terminated_on ? "Niet meer actief" : stages[row.stage]}</p>
        <h1 className="mt-2 text-3xl font-black tracking-tight">{row.company}</h1>
        <p className="mt-2 text-slate-600">{row.city && row.city + " · "}{row.declared_on
          ? "Uitspraak op " + row.declared_on.split("-").reverse().join("-") : "Uitspraakdatum onbekend"}</p>
      </div>
      <div className="flex flex-wrap gap-4">
        {source && <a className={link} href={source} target="_blank" rel="noreferrer">{geveild ? "Bekijk melding op Geveild.com" : row.source_id ? "Dossier bij Faillissement.app" : "Bekijk bron"} ↗</a>}
        {sale && <a className={link} href={sale} target="_blank" rel="noreferrer">Verkoopinformatie ↗</a>}
      </div>
    </div>
    <div className="grid items-start gap-5 lg:grid-cols-[1.15fr_1fr]">
      <div className="grid min-w-0 gap-5">
        <section className="rounded-2xl border border-orange-200 bg-orange-50 p-5">
          <h2 className={title}>Wagenparksignalen</h2>
          <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            <dt>Branche</dt><dd className="font-bold">{row.sector ?? "Onbekend"} <span className="text-[#a64b00]">{"★".repeat(row.stars)}</span></dd>
            <dt>Gevonden</dt><dd className="font-bold">{row.vehicles.join(", ") || (geveild ? "Controleer de kavels bij de bron" : "Geen voertuigtermen gevonden")}</dd>
            {row.report_on && <><dt>Verslag</dt><dd className="font-bold">{row.report_on.split("-").reverse().join("-")}</dd></>}
            <dt>Indicatie</dt><dd className="font-bold">{ownerships[row.ownership_hint]}</dd>
            <dt>Verkoop</dt><dd className="font-bold">{{ unknown: "Onbekend", open: "Mogelijke verkoop", sold: "Mogelijk al verkocht" }[row.sale_hint]}</dd>
          </dl>
          <p className="mt-4 text-sm leading-6 text-amber-950">Controleer de inventarislijst en eventuele leasecontracten. Vraag de curator welke voertuigen verkocht mogen worden en tot wanneer bieden mogelijk is.</p>
          {geveild && <ReportCheck company={row.company} />}
        </section>
        <section className={panel}>
          <h2 className={title}>Beoordeling en opvolging</h2>
          <fieldset disabled={demo} className="min-w-0"><Review row={row} people={curators} today={amsterdamDay(new Date())} /></fieldset>
        </section>
      </div>
      <div className="grid min-w-0 gap-5">
        <section className={panel}>
          <h2 className={title}>Curator</h2>
          {person ? <>
            <p className="mt-3 font-bold">{person.name}</p>
            <p className="text-sm text-slate-600">{[person.office, person.email, person.phone].filter(Boolean).join(" · ")}</p>
            <p className={"mt-2 font-semibold " + (person.relationship === "declined" ? "text-red-800" : "text-slate-700")}>{relationships[person.relationship]}</p>
            <details className="mt-3"><summary className="cursor-pointer text-sm font-bold text-[#a64b00]">Contactgegevens en opkoperslijst wijzigen</summary>
              <fieldset disabled={demo} className="min-w-0"><CuratorForm person={person} /></fieldset>
            </details>
          </> : <p className="mt-3 text-sm text-slate-600">Nog geen curator gekoppeld. Kies een bestaande relatie bij de beoordeling of voeg een curator toe in het overzicht.</p>}
        </section>
        <section className={panel}>
          <h2 className={title}>Contact en biedingen</h2>
          <fieldset disabled={demo} className="min-w-0"><AddEvent row={row} /></fieldset>
          <ol className="mt-6 grid gap-4 border-t border-slate-200 pt-5 text-sm">
            {!events.length && <li className="text-slate-500">Nog geen contactmomenten of biedingen.</li>}
            {events.map(e => <li key={e.id} className="border-l-2 border-orange-400 pl-3">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <strong>{kinds[e.kind]}{e.amount_cents && " · " + formatEuroCents(e.amount_cents)}</strong>
                <time dateTime={e.created_at} className="text-xs text-slate-500">{formatAmsterdamDateTime(e.created_at)}</time>
              </div>
              <p className="mt-1 whitespace-pre-wrap text-slate-700">{e.note}</p>
            </li>)}
          </ol>
        </section>
      </div>
    </div>
  </section></main>;
}
