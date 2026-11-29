import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { getAppUrl } from "@/lib/config/app-url";
import { buildApplicationConfirmationEmail } from "@/lib/email/application-confirmation-template";

const vehicleSchema = z.object({
  registration_normalized: z.string(), make: z.string().nullable(), model: z.string().nullable(),
  variant: z.string().nullable(), year: z.number().nullable(), fuel_type: z.string().nullable(), color: z.string().nullable(),
});
const conditionSchema = z.object({ mileage_km: z.number().nullable(), key_count: z.number().nullable() });
const applicationSchema = z.object({
  id: z.string().uuid(), vehicle_id: z.string().uuid(), seller_contact_id: z.string().uuid(),
  public_reference: z.string().regex(/^[0-9a-f]{24}$/),
});
const sellerSchema = z.object({ id: z.string().uuid(), full_name: z.string(), email: z.string().trim().email() });

async function loadContent(admin: SupabaseClient, applicationId: string, recipient: string) {
  if (!z.string().uuid().safeParse(applicationId).success || !z.string().trim().email().safeParse(recipient).success) throw new Error("application_confirmation_invalid");
  const applicationResult = await admin.from("applications").select("id,vehicle_id,seller_contact_id,public_reference").eq("id", applicationId).maybeSingle();
  const application = applicationSchema.safeParse(applicationResult.data);
  if (applicationResult.error || !application.success || application.data.id !== applicationId) throw new Error("application_confirmation_data_unavailable");

  const sellerResult = await admin.from("seller_contacts").select("id,full_name,email").eq("id", application.data.seller_contact_id).maybeSingle();
  const seller = sellerSchema.safeParse(sellerResult.data);
  if (sellerResult.error || !seller.success || seller.data.id !== application.data.seller_contact_id) throw new Error("application_confirmation_data_unavailable");
  if (seller.data.email.toLowerCase() !== recipient.trim().toLowerCase()) throw new Error("application_confirmation_not_eligible");

  const [vehicleResult, conditionResult] = await Promise.all([
    admin.from("vehicles").select("registration_normalized, make, model, variant, year, fuel_type, color").eq("id", application.data.vehicle_id).maybeSingle(),
    admin.from("condition_reports").select("mileage_km, key_count").eq("application_id", applicationId).maybeSingle(),
  ]);
  const vehicle = vehicleSchema.safeParse(vehicleResult.data);
  const condition = conditionSchema.nullable().safeParse(conditionResult.data);
  if (vehicleResult.error || conditionResult.error || !vehicle.success || !condition.success) throw new Error("application_confirmation_data_unavailable");

  return buildApplicationConfirmationEmail({
    fullName: seller.data.full_name,
    reference: application.data.public_reference,
    vehicle: {
      registration: vehicle.data.registration_normalized, make: vehicle.data.make, model: vehicle.data.model,
      variant: vehicle.data.variant, year: vehicle.data.year, fuelType: vehicle.data.fuel_type, color: vehicle.data.color,
    },
    mileageKm: condition.data?.mileage_km ?? null,
    keyCount: condition.data?.key_count ?? null,
  }, getAppUrl());
}

export async function loadApplicationConfirmationEmail(admin: SupabaseClient, applicationId: string, _payload: unknown, recipient: string) {
  try {
    return await loadContent(admin, applicationId, recipient);
  } catch (error) {
    if (error instanceof Error && /^application_confirmation_(invalid|not_eligible|data_unavailable)$/.test(error.message)) throw error;
    throw new Error("application_confirmation_data_unavailable");
  }
}
