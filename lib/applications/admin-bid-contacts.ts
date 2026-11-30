import "server-only";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

const bidsSchema = z.array(z.object({ id: z.string().uuid(), company_id: z.string().uuid(), amount_cents: z.number().int().positive() }));
const companiesSchema = z.array(z.object({ id: z.string().uuid(), legal_name: z.string(), trade_name: z.string().nullable(), email: z.string(), phone: z.string(), status: z.string() }));

export type AdminBidContact = {
  companyName: string;
  amountCents: number;
  email: string;
  phone: string;
  companyStatus: string;
};

/** Only pass bid IDs from already authorized application/round/deal records.
 * Keep company contact details on the staff-only server; never use service role.
 */
export async function loadAdminBidContacts(bidIds: string[]) {
  await requireAdmin();
  const byBid = new Map<string, AdminBidContact>();
  const ids = [...new Set(bidIds)];
  if (!ids.length) return { ok: true, byBid };
  const client = await createClient();
  const result = await client.from("bids").select("id, company_id, amount_cents").in("id", ids);
  const bids = bidsSchema.safeParse(result.data);
  if (result.error || !bids.success) return { ok: false, byBid };
  const companyIds = [...new Set(bids.data.map(bid => bid.company_id))];
  if (!companyIds.length) return { ok: true, byBid };
  const companyResult = await client.from("companies").select("id, legal_name, trade_name, email, phone, status").in("id", companyIds);
  const companies = companiesSchema.safeParse(companyResult.data);
  if (companyResult.error || !companies.success) return { ok: false, byBid };
  const companyMap = new Map(companies.data.map(company => [company.id, company]));
  for (const bid of bids.data) {
    if (!ids.includes(bid.id)) continue;
    const company = companyMap.get(bid.company_id);
    if (company) byBid.set(bid.id, {
      companyName: company.trade_name?.trim() || company.legal_name,
      amountCents: bid.amount_cents, email: company.email, phone: company.phone, companyStatus: company.status,
    });
  }
  return { ok: true, byBid };
}
