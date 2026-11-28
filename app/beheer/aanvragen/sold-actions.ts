"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdminRole } from "@/lib/auth/dal";
import { createClient } from "@/lib/supabase/server";

const soldInputSchema = z.object({ applicationId: z.string().uuid(), confirmed: z.literal(true) });

export async function markApplicationSoldAction(input: unknown) {
  await requireAdminRole();
  const parsed = soldInputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Bevestig dat deze auto daadwerkelijk verkocht is." };
  const client = await createClient();
  const { error } = await client.rpc("admin_mark_application_sold", { p_application_id: parsed.data.applicationId });
  if (error) {
    const known = [
      ["sale_followup_active", "Er loopt nog een afspraak of koopafhandeling. Rond die eerst af en leg het akkoord van beide partijen vast."],
      ["sale_agreement_required", "Voor deze koopafhandeling ontbreekt het akkoord van beide partijen."],
      ["sale_disputed", "Los eerst het geschil rond deze verkoop op."],
      ["application_archived", "Deze aanvraag is gearchiveerd en kan niet als verkocht worden gemarkeerd."],
    ] as const;
    return { ok: false, message: known.find(([key]) => error.message.includes(key))?.[1] ?? "De auto kon niet als verkocht worden gemarkeerd. Probeer het opnieuw." };
  }
  for (const path of ["/beheer/aanvragen", "/beheer/veilingen", "/beheer/operatie", "/dealer", "/dealer/biedingen", "/dealer/gewonnen", `/beheer/aanvragen/${parsed.data.applicationId}`]) revalidatePath(path);
  revalidatePath("/dealer/aanbod", "layout");
  return { ok: true, message: "De auto is als verkocht gemarkeerd en staat niet meer in het aanbod." };
}
