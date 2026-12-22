import type { Metadata } from "next";
import { PublicLink as Link } from "@/components/public/public-link";
import Image from "next/image";
import { ArrowRight, Building2, Camera, CarFront, ClipboardCheck, MessagesSquare, ShieldCheck } from "lucide-react";

import { PublicPage } from "@/components/public/public-page";
import { CustomerReviews } from "@/components/public/customer-reviews";

export const metadata: Metadata = {
  title: "Over Thijskooptuwauto | Persoonlijk je auto aanbieden",
  description: "Maak kennis met Thijs en lees hoe Thijskooptuwauto jouw autoaanmelding controleert, garages 24 uur laat bieden en de uitkomst persoonlijk met je bespreekt.",
};

const processSteps = [
  ["01", "Meld je auto online aan", "Je start met het kenteken en vult de voertuiggegevens en staat van je auto aan.", CarFront],
  ["02", "Voeg duidelijke foto’s toe", "Je laat de auto van meerdere kanten zien en brengt eventuele schade duidelijk in beeld.", Camera],
  ["03", "Wij controleren je aanvraag", "We controleren de informatie en nemen contact op wanneer er iets ontbreekt.", ClipboardCheck],
  ["04", "Garages bieden 24 uur", "Na goedkeuring zien geselecteerde garages de biedbedragen en kunnen zij elkaar 24 uur overbieden. Daarna bespreken we het hoogste bod met jou.", Building2],
] as const;

export default function AboutPage() {
  return (
    <PublicPage
      eyebrow="Over Thijskooptuwauto"
      title="Persoonlijk contact tijdens iedere stap van je autoaanmelding."
      intro="Achter Thijskooptuwauto staat Thijs. Hij is jouw vaste aanspreekpunt bij de controle van je aanvraag, mogelijke biedingen en de vervolgstappen."
    >
      <section className="grid overflow-hidden rounded-[1.5rem] border border-slate-200 bg-white lg:grid-cols-[.78fr_1.22fr]">
        <figure className="flex min-w-0 flex-col justify-center bg-[#111111] text-white">
          <Image src="/thijs-portret.webp" alt="Portret met duim omhoog" width={840} height={1120} sizes="(min-width: 1024px) 390px, (min-width: 640px) 580px, calc(100vw - 40px)" className="mx-auto block h-auto max-h-[36rem] w-full object-contain" />
          <figcaption className="p-6 text-xl font-black leading-tight sm:p-8">Duidelijke uitleg bij iedere volgende stap.</figcaption>
        </figure>
        <div className="p-8 sm:p-10">
          <p className="eyebrow">Hoi, ik ben Thijs</p>
          <h2 className="mt-3 text-3xl font-black tracking-[-0.04em] sm:text-4xl">Eén vast aanspreekpunt voor jouw aanvraag.</h2>
          <div className="mt-6 space-y-4 leading-7 text-slate-600">
            <p>Thijskooptuwauto is opgezet om particuliere autobezitters op een overzichtelijke manier in contact te brengen met geselecteerde autobedrijven. Je meldt je auto online aan; daarna controleren we eerst of de informatie compleet en bruikbaar is.</p>
            <p>Thijs begeleidt het proces persoonlijk. Hij bespreekt ontbrekende informatie met je en legt de mogelijke vervolgstappen uit. Na 24 uur start het hoogste bod de afspraakroute, maar de hoogste bieder is niet automatisch koper en jij zit door een aanmelding nergens aan vast.</p>
            <p>We doen geen belofte over een gegarandeerd bod, verkoopprijs of vaste doorlooptijd. We kiezen voor een controleerbaar proces met heldere communicatie.</p>
          </div>
          <div className="mt-7 flex flex-wrap gap-4">
            <Link href="/contact" className="inline-flex items-center gap-2 rounded-full bg-[#f7941e] px-6 py-3 font-bold text-[#111111]">Neem contact op <ArrowRight className="size-4" aria-hidden="true" /></Link>
            <a href="tel:+31314642419" className="inline-flex items-center rounded-full border border-slate-300 px-6 py-3 font-bold hover:border-[#a64b00]">Bel 0314-642419</a>
          </div>
        </div>
      </section>

      <CustomerReviews className="mt-12" />

      <section className="mt-12" aria-labelledby="uitgangspunten">
        <p className="eyebrow">Onze uitgangspunten</p>
        <h2 id="uitgangspunten" className="mt-3 text-3xl font-black tracking-[-0.04em] sm:text-4xl">Zorgvuldig, persoonlijk en afgeschermd.</h2>
        <div className="mt-7 grid gap-4 md:grid-cols-3">
          <article className="rounded-2xl border border-slate-200 bg-white p-6"><MessagesSquare className="size-7 text-[#a64b00]" aria-hidden="true" /><h3 className="mt-7 text-xl font-black">Persoonlijk contact</h3><p className="mt-3 leading-7 text-slate-600">We leggen de uitkomst uit en bespreken samen welke vervolgstap passend is.</p></article>
          <article className="rounded-2xl border border-slate-200 bg-white p-6"><Building2 className="size-7 text-[#a64b00]" aria-hidden="true" /><h3 className="mt-7 text-xl font-black">Gecontroleerde autobedrijven</h3><p className="mt-3 leading-7 text-slate-600">Alleen goedgekeurde, niet-geblokkeerde autobedrijven krijgen toegang tot gepubliceerd aanbod.</p></article>
          <article className="rounded-2xl border border-slate-200 bg-white p-6"><ShieldCheck className="size-7 text-[#a64b00]" aria-hidden="true" /><h3 className="mt-7 text-xl font-black">Verkopersgegevens beschermd</h3><p className="mt-3 leading-7 text-slate-600">Dealers zien standaard geen naam, telefoonnummer, e-mailadres of exact adres van de verkoper.</p></article>
        </div>
      </section>

      <section className="mt-12 rounded-[1.5rem] bg-white p-7 sm:p-9" aria-labelledby="werkwijze">
        <p className="eyebrow">De werkwijze</p>
        <h2 id="werkwijze" className="mt-3 max-w-3xl text-3xl font-black tracking-[-0.04em] sm:text-4xl">Hetzelfde duidelijke stappenplan, van kenteken tot besproken uitkomst.</h2>
        <ol className="mt-8 grid gap-4 md:grid-cols-2">
          {processSteps.map(([number, title, text, Icon]) => (
            <li key={number} className="rounded-2xl bg-[#f8f6f2] p-6">
              <div className="flex items-center justify-between"><span className="font-mono font-black text-[#a64b00]">{number}</span><Icon className="size-5 text-[#a64b00]" aria-hidden="true" /></div>
              <h3 className="mt-6 text-xl font-black">{title}</h3>
              <p className="mt-2 leading-7 text-slate-600">{text}</p>
            </li>
          ))}
        </ol>
        <div className="mt-8 flex flex-wrap gap-5">
          <Link href="/auto-aanmelden" className="inline-flex items-center gap-2 rounded-full bg-[#111111] px-6 py-3 font-bold text-white">Start uw taxatie <ArrowRight className="size-4" aria-hidden="true" /></Link>
          <Link href="/hoe-werkt-het" className="inline-flex items-center font-bold text-[#a64b00] hover:underline">Bekijk het volledige proces</Link>
        </div>
      </section>
    </PublicPage>
  );
}
