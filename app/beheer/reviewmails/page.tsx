import Link from "next/link";

import { SaleReviewTestForm } from "@/components/admin/sale-review-test-form";
import { PortalHeader } from "@/components/portal/portal-header";
import { requireAdminRole } from "@/lib/auth/dal";

export const metadata = { title: "Google-reviewmails testen | Beheer", robots: { index: false, follow: false } };

export default async function ReviewEmailsAdminPage() {
  await requireAdminRole();
  const configured = Boolean(process.env.GOOGLE_REVIEW_URL?.trim());
  const enabled = process.env.REVIEW_REQUESTS_ENABLED === "true";
  const initialRecipient = process.env.REVIEW_REQUEST_TEST_EMAIL?.trim() || "info@thijskooptuwauto.nl";

  return <main className="portal-page"><section className="portal-panel">
    <PortalHeader area="beheer" />
    <p className="eyebrow">Google-reviews</p>
    <h1 className="mt-3 text-3xl font-black">Reviewmails na een verkoop</h1>
    <p className="mt-4 max-w-2xl leading-7 text-slate-600">
      Na een echte, door beheer geregistreerde verkoop wordt één reviewverzoek ingepland voor 24 uur later.
      Versturing gebruikt dezelfde mailwachtrij als de overige meldingen.
    </p>
    <p className={"mt-4 text-sm font-bold " + (enabled ? "text-emerald-700" : "text-amber-800")}>
      Automatische verzending: {enabled ? "ingeschakeld" : "uitgeschakeld, in afwachting van de proefmail"}.
    </p>
    <section className="mt-8 rounded-xl border border-slate-200 bg-white p-5">
      <h2 className="text-xl font-bold">Stuur eerst een proefmail</h2>
      <p className="mt-2 text-sm text-slate-600">
        Deze handmatige test verstuurt uitsluitend naar het opgegeven adres, en markeert geen auto als verkocht.
        Controleer afzender, opmaak en de knop naar Google. Schakel daarna pas REVIEW_REQUESTS_ENABLED in bij Vercel.
      </p>
      <SaleReviewTestForm initialRecipient={initialRecipient} configured={configured} />
    </section>
    <p className="mt-6 text-sm text-slate-500">
      <Link href="/beheer/aanvragen" className="font-bold text-[#a64b00] underline">Terug naar autoaanvragen</Link>
    </p>
  </section></main>;
}
