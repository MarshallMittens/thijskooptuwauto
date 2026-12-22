import Image from "next/image";
import { PublicLink as Link } from "@/components/public/public-link";
import { CheckCircle2, Star } from "lucide-react";
import { LanguageSwitch } from "@/components/public/language-switch";
import { TrustTicker } from "@/components/public/trust-ticker";
import { ChristmasLights } from "@/components/public/christmas-lights";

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
      <aside className="relative z-40 min-h-12 border-b border-[#f7941e]/25 bg-[#1a1a1a] text-white has-[details[open]]:z-[60]" aria-label="Waarom Thijskooptuwauto">
        <div className="mx-auto flex max-w-[1440px] min-w-0 items-center gap-1 px-2 sm:gap-3 sm:px-5 lg:px-8">
          <TrustTicker items={[
            <TrustItem key="safe">Veilig en vrijblijvend aanmelden</TrustItem>,
            <TrustItem key="personal">Persoonlijk begeleid door Thijs</TrustItem>,
            <TrustItem key="garages">Alleen gecontroleerde garages</TrustItem>,
            <Link key="reviews" href="/over-ons#klantervaringen" className="flex min-w-0 flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 text-center transition-colors hover:text-[#ffb45a]" aria-label={`Google-beoordeling: ${googleReviewSummary.rating.toLocaleString("nl-NL")} van 5 uit ${googleReviewSummary.reviewCount} reviews`}>
              <Star className="size-4 shrink-0 fill-[#f7941e] text-[#f7941e]" aria-hidden="true" />
              <span className="text-white/70">Google</span>
              <strong>{googleReviewSummary.rating.toLocaleString("nl-NL")} / 5</strong>
              <span className="text-white/60">({googleReviewSummary.reviewCount} reviews)</span>
            </Link>,
          ]} />
          <div data-testid="header-language-slot" className="flex shrink-0 items-center pl-1 sm:pl-3 xl:border-l xl:border-white/15"><LanguageSwitch /></div>
        </div>
      </aside>
      <header className={inverse ? "sticky top-0 z-50 border-b border-white/10 bg-[#090909]/95 text-white backdrop-blur-sm" : "sticky top-0 z-50 border-b border-white/10 bg-[#090909] text-white"}>
        <div className="relative z-10 mx-auto flex max-w-[1240px] items-center justify-between gap-3 px-4 py-3 sm:px-8 lg:px-10">
          <Link href="/" className="inline-flex shrink-0 items-center" aria-label="Thijs koopt uw auto — startpagina">
            <Image src="/tkua-logo.png" alt="" width={220} height={222} priority className="h-12 w-auto sm:h-14 lg:h-16 xl:h-20" />
          </Link>
          <nav aria-label="Hoofdnavigatie" className="hidden min-w-0 flex-wrap items-center justify-end gap-x-5 text-sm font-semibold text-white/85 lg:flex">
            {links.map(([label, href]) => <Link key={href} href={href} className="public-nav-link inline-flex min-h-11 items-center hover:text-[#f7941e]"><span className="public-nav-label">{label}</span></Link>)}
          </nav>
          <div className="ml-auto flex min-w-0 items-center justify-end gap-2 lg:ml-0">
            <Link href="/inloggen?returnTo=%2Fdealer" className="public-interactive hidden min-h-11 items-center gap-2 whitespace-nowrap rounded-full border border-white/25 px-3 py-2.5 text-sm font-bold text-white hover:border-[#f7941e] hover:text-[#ffb45a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f7941e] lg:inline-flex" aria-label="Voor bedrijven: inloggen">
              <span>Inloggen dealer</span>
            </Link>
            <Link href="/auto-aanmelden" className="public-interactive inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-full bg-[#f7941e] px-3 py-2.5 text-sm font-black text-[#090909] hover:bg-[#ffad45] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f7941e] sm:px-5">Meld je auto aan</Link>
          </div>
          <MobileMenu label="Hoofdmenu" iconOnly className="public-mobile-menu lg:hidden">
            <nav aria-label="Mobiele hoofdnavigatie" className="grid gap-1">{links.map(([label, href]) => <Link key={href} href={href} className="public-nav-link flex min-h-11 items-center rounded-xl px-3 py-2 font-bold hover:bg-orange-50"><span className="public-nav-label">{label}</span></Link>)}<Link href="/inloggen?returnTo=%2Fdealer" aria-label="Voor bedrijven: inloggen" className="public-interactive mt-2 flex min-h-11 items-center rounded-xl border border-orange-200 px-3 py-2 font-bold text-[#a64b00]">Inloggen dealer</Link></nav>
          </MobileMenu>
        </div>
        <ChristmasLights />
      </header>
    </>
  );
}

function TrustItem({ children }: { children: React.ReactNode }) {
  return <span className="inline-flex min-w-0 items-center justify-center gap-1.5 text-center"><CheckCircle2 className="size-4 shrink-0 text-[#f7941e]" aria-hidden="true" />{children}</span>;
}
