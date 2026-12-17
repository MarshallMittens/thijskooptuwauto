import "server-only";
import { requireAdminRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";
import type { Curator, Overview, ContactEvent } from "@/lib/insolvency/model";
import { previewData, previewOnly } from "./preview";

async function allRows<T>(read: (start: number) => PromiseLike<{ data: T[] | null; error: unknown }>) {
  const rows: T[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await read(offset);
    if (error || !data) throw new Error("tracker_unavailable");
    rows.push(...data);
    if (data.length < 500) return rows;
  }
}

type Client = Awaited<ReturnType<typeof createClient>>;
const people = (db: Client) => allRows<Curator>(offset =>
  db.from("insolvency_curators").select("*").order("name").order("id").range(offset, offset + 499));

export async function overview() {
  await requireAdminRole();
  if (previewOnly()) return previewData();
  const db = await createClient();
  const [cases, curators, state] = await Promise.all([
    allRows<Overview>(offset => db.from("insolvency_cases")
      .select("id,company,case_number,city,declared_on,curator_id,sector,stars,score,vehicles,ownership_hint,sale_hint,ownership,stage,terminated_on,follow_up,signal_at,seen_at")
      .order("score", { ascending: false }).order("signal_at", { ascending: false }).order("id").range(offset, offset + 499)),
    people(db), db.from("insolvency_sync").select("*").eq("id", 1).single(),
  ]);
  if (state.error) throw new Error("tracker_unavailable");
  return { cases, curators, state: state.data };
}

export async function dossier(id: string) {
  await requireAdminRole();
  if (previewOnly()) {
    const { cases, curators, events } = previewData();
    const row = cases.find(r => r.id === id);
    return { row, curators, events: row?.stage === "contacted" ? events : [] };
  }
  const db = await createClient();
  const [row, curators, events] = await Promise.all([
    db.from("insolvency_cases").select("*").eq("id", id).maybeSingle(),
    people(db),
    allRows<Pick<ContactEvent, "id" | "kind" | "note" | "created_at" | "amount_cents">>(offset => db.from("insolvency_events").select("id,kind,note,amount_cents,created_at")
      .eq("case_id", id).order("created_at", { ascending: false }).order("id").range(offset, offset + 499)),
  ]);
  if (row.error) throw new Error("tracker_unavailable");
  return { row: row.data, curators, events };
}
