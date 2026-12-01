import Image from "next/image";
import Link from "next/link";
import { CheckCircle2, Star } from "lucide-react";
import { LanguageSwitch } from "@/components/public/language-switch";
import { TrustTicker } from "@/components/public/trust-ticker";

import { googleReviewSummary } from "@/lib/public/google-reviews";
import { MobileMenu } from "@/components/ui/mobile-menu";

const links = [
  ["Hoe werkt het?", "/hoe-werkt-het"],
  ["Over ons", "/over-ons"],
  ["Veelgestelde vragen", "/veelgestelde-vragen"],
  ["Contact", "/contact"],
] as const;

export function SiteHeader({ inverse = false }: { inverse?: boolean }) {
  return (
    <>
      <aside className="relative z-40 min-h-12 border-b border-[#f7941e]/25 bg-[#1a1a1a] text-white has-[details[open]]:z-[60]" aria-label="Waarom Thijskooptuauto">
        <div className="mx-auto flex max-w-[1440px] min-w-0 items-center gap-1 px-2 sm:gap-3 sm:px-5 lg:px-8">
          <TrustTicker>
          <div className="flex min-w-max items-center px-2 py-2.5 text-xs font-bold sm:px-3 xl:grid xl:min-w-0 xl:grid-cols-4 xl:text-sm">
            <TrustItem>Veilig en vrijblijvend aanmelden</TrustItem>
            <TrustItem>Persoonlijk begeleid door Thijs</TrustItem>
            <TrustItem>Alleen gecontroleerde garages</TrustItem>
            <Link href="/over-ons#klantervaringen" className="flex shrink-0 items-center gap-2 whitespace-nowrap border-l border-white/15 px-4 transition-colors hover:text-[#ffb45a] xl:justify-center xl:px-3" aria-label={`Google-beoordeling: ${googleReviewSummary.rating.toLocaleString("nl-NL")} van 5 uit ${googleReviewSummary.reviewCount} reviews`}>
              <Star className="size-4 fill-[#f7941e] text-[#f7941e]" aria-hidden="true" />
              <span className="text-white/70">Google</span>
              <strong>{googleReviewSummary.rating.toLocaleString("nl-NL")} / 5</strong>
              <span className="text-white/60">({googleReviewSummary.reviewCount} reviews)</span>
            </Link>
          </div>
          </TrustTicker>
          <div className="flex shrink-0 items-center border-l border-white/15 pl-2 sm:pl-3"><LanguageSwitch /></div>
        </div>
      </aside>
      <header className={inverse ? "sticky top-0 z-50 border-b border-white/10 bg-[#090909]/95 text-white backdrop-blur-sm" : "sticky top-0 z-50 border-b border-white/10 bg-[#090909] text-white"}>
        <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-3 px-4 py-3 sm:px-8 lg:px-10">
          <Link href="/" className="inline-flex shrink-0 items-center" aria-label="Thijs koopt uw auto — startpagina">
            <Image src="/tkua-logo.png" alt="" width={220} height={222} priority className="h-12 w-auto sm:h-14 xl:h-20" />
          </Link>
          <nav aria-label="Hoofdnavigatie" className="hidden min-w-0 flex-wrap items-center justify-end gap-x-5 text-sm font-semibold text-white/85 xl:flex">
            {links.map(([label, href]) => <Link key={href} href={href} className="inline-flex min-h-11 items-center transition-colors hover:text-[#f7941e]">{label}</Link>)}
          </nav>
          <div className="ml-auto flex min-w-0 items-center justify-end gap-2 xl:ml-0">
            <Link href="/inloggen?returnTo=%2Fdealer" className="hidden min-h-11 items-center gap-2 whitespace-nowrap rounded-full border border-white/25 px-3 py-2.5 text-sm font-bold text-white transition-colors hover:border-[#f7941e] hover:text-[#ffb45a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f7941e] xl:inline-flex" aria-label="Voor bedrijven: inloggen">
              <span>Inloggen dealer</span>
            </Link>
            <Link href="/auto-aanmelden" className="inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-full bg-[#f7941e] px-3 py-2.5 text-sm font-black text-[#090909] transition-colors hover:bg-[#ffad45] sm:px-5">Meld je auto aan</Link>
          </div>
          <MobileMenu label="Hoofdmenu" iconOnly className="xl:hidden">
            <nav aria-label="Mobiele hoofdnavigatie" className="grid gap-1">{links.map(([label, href]) => <Link key={href} href={href} className="flex min-h-11 items-center rounded-xl px-3 py-2 font-bold hover:bg-orange-50">{label}</Link>)}<Link href="/inloggen?returnTo=%2Fdealer" aria-label="Voor bedrijven: inloggen" className="mt-2 flex min-h-11 items-center rounded-xl border border-orange-200 px-3 py-2 font-bold text-[#a64b00]">Inloggen dealer</Link></nav>
          </MobileMenu>
        </div>
      </header>
    </>
  );
}

function TrustItem({ children }: { children: React.ReactNode }) {
  return <span className="flex shrink-0 items-center gap-2 whitespace-nowrap border-l border-white/15 px-4 first:border-l-0 first:pl-0 xl:min-w-0 xl:whitespace-normal xl:justify-center xl:px-3 xl:first:pl-3"><CheckCircle2 className="size-4 shrink-0 text-[#f7941e]" aria-hidden="true" />{children}</span>;
}
