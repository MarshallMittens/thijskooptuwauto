"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CarFront } from "lucide-react";
import { MobileMenu } from "@/components/ui/mobile-menu";

import { signOut } from "@/app/auth/actions";

type NavigationItem = { href: string; label: string; exact?: boolean; activePrefix?: string; primary?: boolean };

const adminItems: NavigationItem[] = [
  { href: "/beheer/aanvragen", label: "Autoaanvragen", primary: true },
  { href: "/beheer", label: "Bedrijven", exact: true },
  { href: "/beheer/veilingen", label: "Lopende veilingen" },
  { href: "/beheer/kosten", label: "Kosten & facturen" },
];

const dealerItems: NavigationItem[] = [
  { href: "/dealer", label: "Aanbod", exact: true, activePrefix: "/dealer/aanbod/" },
  { href: "/dealer/biedingen", label: "Mijn biedingen" },
  { href: "/dealer/gewonnen", label: "Gewonnen dossiers" },
];

const base = "inline-flex min-h-11 items-center justify-center rounded-xl border px-4 py-2 text-center text-sm font-bold leading-5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a64b00]";
const outline = "border-[#c45b00] bg-white text-[#a64b00] hover:bg-orange-50 active:bg-orange-100";

export function PortalNavigation({ area, canSwitchPortal, showTracker = false }: { area: "beheer" | "dealer"; canSwitchPortal: boolean; showTracker?: boolean }) {
  const pathname = usePathname();
  const items: NavigationItem[] = area === "beheer"
    ? [...adminItems, ...(showTracker ? [{ href: "/beheer/faillissementen", label: "Faillissementen" }] : [])]
    : dealerItems;

  const navigationItems = items.map((item) => {
      const active = pathname === item.href || (!item.exact && pathname.startsWith(`${item.href}/`)) || Boolean(item.activePrefix && pathname.startsWith(item.activePrefix));
      const colors = item.primary ? "border-[#c45b00] bg-[#f7941e] text-[#111111] shadow-md hover:bg-[#ffad45] active:bg-[#ee8500]" : active ? "border-[#a64b00] bg-[#a64b00] text-white hover:bg-[#8b3f00] active:bg-[#703200]" : outline;
      return <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={`${base} ${colors} ${item.primary ? "col-span-2 gap-2 py-3" : ""} ${item.primary && active ? "ring-2 ring-[#f7941e]/40 ring-offset-2" : ""}`}>
        {item.primary && <CarFront className="size-5 shrink-0" aria-hidden="true" />}
        {item.label}
      </Link>;
    });
  const accountActions = <div className={`col-span-2 grid gap-2 sm:flex sm:items-center ${canSwitchPortal ? "grid-cols-2" : "grid-cols-1"}`}>
      {canSwitchPortal && <Link href={area === "beheer" ? "/dealer" : "/beheer"} className={`${base} ${outline}`}>
        {area === "beheer" ? "Naar dealerportaal" : "Naar beheer"}
      </Link>}
      <form action={signOut} className="flex"><button type="submit" className={`${base} w-full border-slate-300 bg-slate-100 font-medium text-slate-900 hover:bg-slate-200 active:bg-slate-300`}>Uitloggen</button></form>
    </div>;
  return <nav aria-label={area === "beheer" ? "Beheernavigatie" : "Dealernavigatie"} className="min-w-0 lg:w-auto lg:flex-1">
    <div className="hidden flex-wrap items-center gap-2 lg:flex lg:justify-end">{navigationItems}{accountActions}</div>
    <MobileMenu label="Portaalmenu" className="lg:hidden"><div className="grid grid-cols-2 gap-2">{navigationItems}{accountActions}</div></MobileMenu>
  </nav>;
}
