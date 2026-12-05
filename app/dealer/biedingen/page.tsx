import { z } from "zod";

import { DealerBidsList } from "@/components/dealer/bid-overviews";
import { DealerHeader } from "@/components/dealer/dealer-header";
import { requireDealer } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import { markCurrentDealerBidLinks } from "@/lib/bids/dealer-live-offers";

export const metadata = { robots: { index: false, follow: false } };
const bidSchema = z.object({ id: z.string().uuid(), listingId: z.string().uuid(), registration: z.string(), make: z.string().nullable(), model: z.string().nullable(), amountCents: z.number(), highestBidCents: z.number().nullable(), isHighest: z.boolean(), confirmedForRevision: z.boolean().optional(), createdAt: z.string(), roundEndsAt: z.string(), roundStatus: z.string(), outcomeStatus: z.string() });

export default async function DealerBidsPage() {
  await requireDealer();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_my_bids");
  const parsed = z.array(bidSchema).safeParse(data);
  return <main className="portal-page"><section className="portal-panel dealer-panel"><DealerHeader /><div className="mt-8"><p className="eyebrow">Jouw biedhistorie</p><h1 className="mt-3 text-3xl font-black sm:text-4xl">Mijn biedingen</h1><p className="mt-3 text-slate-600">Hier staan de biedingen van jouw bedrijf. Op de voertuigpagina zie je daarnaast alle bedragen uit de open biedhistorie, zonder namen van andere garages.</p></div>{error || !parsed.success ? <p className="mt-8 rounded-xl bg-red-50 p-4 text-red-800">De biedingen konden niet veilig worden geladen.</p> : parsed.data.length ? <DealerBidsList bids={markCurrentDealerBidLinks(parsed.data)} /> : <p className="mt-8 rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-600">Jouw bedrijf heeft nog geen biedingen geplaatst.</p>}</section></main>;
}
