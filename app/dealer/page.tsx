import Link from "next/link";
import { z } from "zod";

import { DealerListingFilters, DealerListingGrid } from "@/components/dealer/listing-overview";
import { DealerHeader } from "@/components/dealer/dealer-header";
import { requireDealer } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { DEALER_OFFER_STATUS, isLiveDealerOffer } from "@/lib/bids/offer-status";
import { PortalAutoRefresh } from "@/components/portal/portal-auto-refresh";

export const metadata = { robots: { index: false, follow: false } };

const listingSchema = z.object({
  id: z.string().uuid(),
  vehicle: z.object({ registration: z.string(), make: z.string().nullable(), model: z.string().nullable(), variant: z.string().nullable(), year: z.number().nullable(), fuelType: z.string().nullable(), color: z.string().nullable(), vehicleType: z.string().nullable() }),
  condition: z.object({ mileageKm: z.number().nullable() }),
  publishedAt: z.string().nullable(),
  round: z.object({ id: z.string().uuid(), startsAt: z.string(), endsAt: z.string(), status: z.enum(["scheduled", "active", "closed", "cancelled"]), outcomeStatus: z.string(), minimumIncrementCents: z.number() }),
  highestBidCents: z.number().nullable(),
  ownHighestBidCents: z.number().nullable(),
  bidCount: z.number(),
  photoPath: z.string().nullable(),
});

export default async function DealerPage({ searchParams }: { searchParams: Promise<{ q?: string; merk?: string; melding?: string }> }) {
  await requireDealer();
  const query = await searchParams;
  const q = (query.q ?? "").slice(0, 80);
  const make = (query.merk ?? "").slice(0, 80);
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_dealer_listings", { p_query: q || null, p_make: make || null, p_round_status: DEALER_OFFER_STATUS });
  const parsed = z.array(listingSchema).safeParse(data);

  const observedAt = Date.now();
  const listings = !error && parsed.success ? await Promise.all(parsed.data.filter(listing => isLiveDealerOffer(listing.round, observedAt)).map(async (listing) => {
    if (!listing.photoPath) return { ...listing, photoUrl: null };
    const { data: signed } = await supabase.storage.from("vehicle-photos").createSignedUrl(listing.photoPath, 300);
    return { ...listing, photoUrl: signed?.signedUrl ?? null };
  })) : [];

  return (
    <main className="portal-page">
      <section className="portal-panel dealer-panel">
        <DealerHeader />
        <PortalAutoRefresh />
        <div className="mt-8"><p className="eyebrow">Aanbod voor garages</p><h1 className="mt-3 text-3xl font-black sm:text-4xl tracking-[-0.05em]">Beschikbare auto’s</h1><p className="mt-3 text-slate-600">Alle goedgekeurde garages zien dezelfde biedbedragen, maar niet welke garage erachter zit. Naam, contactgegevens en adres van de verkoper blijven afgeschermd.</p></div>
        <aside className="mt-6 rounded-2xl border border-orange-200 bg-orange-50/70 p-5 text-sm leading-6 text-slate-700" aria-labelledby="dealer-voorwaarden"><h2 id="dealer-voorwaarden" className="text-lg font-black text-slate-950">Je garage is goedgekeurd · zo werkt deelnemen</h2><ul className="mt-3 list-disc space-y-2 pl-5"><li>Bied namens je eigen goedgekeurde bedrijf en met een serieuze aankoopintentie.</li><li>Een biedronde duurt 24 uur. Biedbedragen zijn zichtbaar; de identiteit van andere bieders blijft verborgen.</li><li>Het hoogste bod start de afspraakroute. Er ontstaat nog geen automatische koop.</li><li>Als koper verzorg je inspectie en afgesproken ophalen. Bespreek afwijkingen en eventuele prijswijzigingen vooraf met de verkoper.</li><li>Gebruik vrijgegeven contactgegevens uitsluitend voor de afhandeling van deze auto. Regel de overschrijving en het vrijwaringsbewijs samen met de verkoper.</li><li>Transport- en servicekosten worden vooraf expliciet afgesproken. Definitieve tarieven en betaalvoorwaarden zijn nog niet vastgesteld.</li><li>Houd je account beveiligd. Meld vragen of klachten bij Thijs.</li></ul><p className="mt-4">Dit is een samenvatting van de <Link href="/privacy-en-voorwaarden" className="font-bold text-[#a64b00] underline">volledige conceptvoorwaarden en privacy-informatie</Link>, geen afzonderlijk akkoord of koopcontract.</p></aside>
        <DealerListingFilters query={q} make={make} />
        <p className="mt-3 text-sm text-slate-600">Je ziet uitsluitend veilingen waarop je nu kunt bieden. Je eigen biedingen en gewonnen dossiers staan apart.</p>
        {query.melding === "veiling-afgelopen" && <p className="mt-4 rounded-xl bg-slate-100 p-4 text-sm font-semibold" role="status">Deze veiling is niet meer actief. Bekijk het actuele aanbod hieronder.</p>}
        {error || !parsed.success ? <p className="mt-8 rounded-xl bg-red-50 p-4 text-red-800">Het aanbod kon niet veilig worden geladen.</p> : listings.length ? <DealerListingGrid listings={listings} /> : <p className="mt-8 rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-600">Geen voertuigen gevonden met deze filters.</p>}
      </section>
    </main>
  );
}
