import type { Metadata } from "next";
import { PublicPage } from "@/components/public/public-page";
import { LEGAL_DOWNLOAD, LEGAL_VERSION, terms, privacy } from "@/lib/legal/documents";

export const metadata: Metadata = { title: "Algemene voorwaarden en privacy | Thijskooptuwauto", description: "Voorwaarden voor gratis autoaanmelding, bemiddeling, bieden, afspraken en privacy bij Thijskooptuwauto." };

export default function LegalPage() {
  return <PublicPage eyebrow={`Voorwaarden · versie ${LEGAL_VERSION}`} title="Algemene voorwaarden en privacy." intro="Lees hoe de gratis aanmelding, bemiddeling en verdere afspraken werken en wat er met je gegevens gebeurt.">
    <div className="space-y-6">
      <nav aria-label="Voorwaarden en privacy" className="flex flex-wrap gap-4 rounded-2xl border border-orange-200 bg-orange-50 p-6 font-bold">
        <a href="#voorwaarden" className="text-[#a64b00] underline">Algemene voorwaarden</a>
        <a href="#privacy" className="text-[#a64b00] underline">Privacyverklaring</a>
        <a href={LEGAL_DOWNLOAD} download className="text-[#a64b00] underline">Download en bewaar deze versie (.txt)</a>
      </nav>
      <section id="voorwaarden" className="scroll-mt-32 space-y-5" aria-labelledby="voorwaarden-titel">
        <h2 id="voorwaarden-titel" className="text-3xl font-black">Algemene voorwaarden</h2>
        {terms.map(([title,body])=><section key={title} className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8"><h3 className="text-xl font-bold">{title}</h3><p className="mt-3 whitespace-pre-line leading-7 text-slate-700">{body}</p></section>)}
      </section>
      <section id="privacy" className="scroll-mt-32 space-y-5" aria-labelledby="privacy-titel">
        <h2 id="privacy-titel" className="text-3xl font-black">Privacyverklaring</h2>
        {privacy.map(([title,body])=><section key={title} className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8"><h3 className="text-xl font-bold">{title}</h3><p className="mt-3 leading-7 text-slate-700">{body}</p></section>)}
        <p className="text-sm text-slate-600">Meer informatie over je privacyrechten: <a href="https://autoriteitpersoonsgegevens.nl" className="underline" rel="noreferrer">Autoriteit Persoonsgegevens</a>.</p>
      </section>
    </div>
  </PublicPage>;
}
