import Image from "next/image";
import Link from "next/link";

import { PortalNavigation } from "@/components/portal/portal-navigation";
import { getAccessContext } from "@/lib/auth/dal";

export async function PortalHeader({ area }: { area: "beheer" | "dealer" }) {
  const context = await getAccessContext();
  const canSwitchPortal = Boolean(context?.isStaff && context.canUseDealerPortal);

  return <header className="mb-6 flex items-center justify-between gap-3 border-b border-slate-200 pb-4 sm:mb-8 sm:flex-wrap sm:gap-5 sm:pb-5">
    <Link href={area === "beheer" ? "/beheer" : "/dealer"} className="inline-flex min-w-0 shrink-0 items-center gap-3" aria-label={area === "beheer" ? "Beheeromgeving — bedrijven" : "Dealerportaal — aanbod"}>
      <span className="rounded-xl bg-[#090909] px-2 py-1"><Image src="/tkua-logo.png" alt="" width={220} height={222} className="h-10 w-auto sm:h-14" /></span>
      <span className="font-black"><span className="min-[400px]:hidden">{area === "beheer" ? "Beheer" : "Dealer"}</span><span className="hidden min-[400px]:inline">{area === "beheer" ? "Beheeromgeving" : "Dealerportaal"}</span></span>
    </Link>
    <PortalNavigation area={area} canSwitchPortal={canSwitchPortal} showTracker={area === "beheer" && context?.staffRole === "admin" && context.isStaff} />
  </header>;
}
