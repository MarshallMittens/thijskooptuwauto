"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdminRole } from "@/lib/auth/dal";
import { parseEuroAmountToCents } from "@/lib/bids/amount";
import { analyse } from "@/lib/insolvency/analyse";
import { amsterdamDay, secureLink, trackerPath } from "@/lib/insolvency/model";
import { fields } from "@/lib/insolvency/signals";
import { createClient } from "@/lib/supabase/server";
import { previewOnly } from "./preview";

const uuid = z.string().uuid();
const optional = (value: z.ZodString) => z.union([z.literal(""), value]).transform(s => s || null);
const link = optional(z.string().max(2048)).refine(v => !v || !!secureLink(v), "Gebruik een geldige https-link.");
const curator_id = optional(uuid);
const contact = {
  office: optional(z.string().max(250)),
  email: optional(z.string().email().max(254)),
  phone: optional(z.string().max(50).regex(/^[0-9+(). -]+$/)),
};
const command = z.discriminatedUnion("task", [
  z.object({ task: z.literal("curator"), name: z.string().min(1).max(250), ...contact }),
  z.object({ task: z.literal("relationship"), id: uuid, relationship: z.enum(["new", "asked", "listed", "declined"]), ...contact }),
  z.object({
    task: z.literal("new"), company: z.string().min(1).max(250), city: optional(z.string().max(150)),
    case_number: z.string().transform(s => s.toUpperCase().replace(/\s/g, "")).pipe(z.string().regex(/^F[./-]?\d[A-Z0-9./-]{1,61}$/)),
    declared_on: z.string().date().refine(day => day <= amsterdamDay(new Date())),
    sbi: optional(z.string().regex(/^[0-9.]{3,8}$/)), report: z.string().max(80000),
    source_url: link, curator_id, entity: z.literal("yes"),
  }),
  z.object({
    task: z.literal("review"), id: uuid, revision: z.coerce.number().int().positive(),
    stage: z.enum(["new", "review", "contacted", "bid", "won", "closed"]),
    ownership: z.enum(["unknown", "owned", "lease", "mixed", "none"]),
    evidence: optional(z.string().max(2000)), sale_url: link, follow_up: optional(z.string().date()), curator_id,
  }),
  z.object({
    task: z.literal("event"), id: uuid, request_id: uuid,
    kind: z.enum(["note", "call", "email", "bid"]), note: z.string().min(1).max(2000),
    amount: z.string().max(15).optional(),
  }),
]);

export async function saveTracker(form: FormData) {
  await requireAdminRole();
  if (previewOnly()) return { error: "De voorbeeldweergave is alleen-lezen." };
  const values = Object.fromEntries(Array.from(form, ([key, value]) => [key, typeof value === "string" ? value.trim() : null]));
  const parsed = command.safeParse(values);
  if (!parsed.success) return { error: "Controleer de verplichte velden, de datums, het zaaknummer en eventuele links." };
  const entry = parsed.data;
  const db = await createClient();
  const failed = { error: "Opslaan is niet gelukt. Controleer de invoer en probeer opnieuw." };
  try {
    switch (entry.task) {
      case "curator": {
        const { name, office, email, phone } = entry;
        const { error } = await db.from("insolvency_curators").insert({ name, office, email, phone });
        if (error) return failed;
        break;
      }
      case "relationship": {
        const { office, email, phone, relationship } = entry;
        const { error } = await db.from("insolvency_curators").update({ office, email, phone, relationship })
          .eq("id", entry.id).select("id").single();
        if (error) return failed;
        break;
      }
      case "new": {
        const { company, case_number, city, declared_on, source_url, curator_id, sbi, report } = entry;
        const signals = analyse({ name: company, sbi, report });
        const { data, error } = await db.from("insolvency_cases").insert({
          company, case_number, city, declared_on, source_url, curator_id, ...fields(signals),
        }).select("id").single();
        if (error?.code === "23505") return { error: "Dit zaaknummer staat al in de tracker." };
        if (error) return failed;
        revalidatePath(trackerPath);
        return { dossier: data.id };
      }
      case "review": {
        const { id, revision, stage, ownership, evidence, sale_url, follow_up, curator_id } = entry;
        if (ownership !== "unknown" && !evidence) return { error: "Vul in hoe en wanneer het eigendom is gecontroleerd." };
        const { data, error } = await db.from("insolvency_cases").update({
          stage, ownership, evidence, sale_url, follow_up, curator_id, seen_at: new Date().toISOString(),
        }).eq("id", id).eq("revision", revision).select("id").maybeSingle();
        if (error) return failed;
        if (!data) return { error: "Het dossier is intussen gewijzigd. Vernieuw de pagina en controleer de wijzigingen." };
        break;
      }
      case "event": {
        const { id, kind, note, request_id } = entry;
        const amount = kind === "bid" ? parseEuroAmountToCents(entry.amount ?? "") : null;
        if (kind === "bid" && (!amount || amount > 9_999_999_999)) return { error: "Geef een geldig positief bod op in euro’s, zonder duizendtallenpunten." };
        const { error } = await db.rpc("log_insolvency_event", {
          p_case_id: id, p_kind: kind, p_note: note, p_amount_cents: amount, p_request_id: request_id,
        });
        if (error?.message === "bid_not_allowed") return { error: "Controleer of het dossier open is en het eigendom met bewijs is vastgelegd." };
        if (error) return failed;
      }
    }
    revalidatePath(trackerPath);
    revalidatePath(trackerPath + "/[id]", "page");
    return { success: true };
  } catch {
    return failed;
  }
}
