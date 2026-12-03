import { createAdminClient } from "@/lib/supabase/admin";
import { SALES_BASELINE_AT, salesCounterCutoff, salesSnapshot } from "@/lib/public/sales-counter";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// This endpoint accepts no database filters or user identifiers. Only the
// aggregate count and its reporting date are returned, never a row or ID.
export async function GET() {
  const asOf = salesCounterCutoff(Date.now());
  const headers = { "Cache-Control": "public, max-age=60, s-maxage=300", "X-Robots-Tag": "noindex, nofollow" };
  try {
    if (asOf === SALES_BASELINE_AT) return Response.json(salesSnapshot(0, asOf), { headers });
    const admin = createAdminClient();
    const { count, error } = await admin.from("applications").select("id", { count: "exact", head: true })
      .gt("sold_at", SALES_BASELINE_AT).lte("sold_at", asOf);
    if (error || count === null) throw new Error("sales_count_unavailable");
    return Response.json(salesSnapshot(count, asOf), { headers });
  } catch {
    // The client keeps its last confirmed aggregate and advances only the schedule.
    // Never expose private database diagnostics or guess the database count.
    return Response.json({ error: "sales_count_unavailable" }, { status: 503, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" } });
  }
}
