import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import sharp from "sharp";

import { getAppUrl } from "@/lib/config/app-url";
import { APPLICATION_PHOTO_CID, buildApplicationConfirmationEmail } from "@/lib/email/application-confirmation-template";

const photoSchema = z.object({
  id: z.string().uuid(), application_id: z.string().uuid(), removed_at: z.null(),
  review_status: z.enum(["pending", "approved"]),
  storage_path: z.string().min(1).max(1024).regex(/^[a-zA-Z0-9_./-]+$/).refine(p => !p.startsWith("/") && !p.split("/").includes("..")),
  size_bytes: z.number().int().positive().max(10 * 1024 * 1024),
});
const photoColumns = "id,application_id,removed_at,review_status,storage_path,size_bytes";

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

  const firstPhoto = await admin.from("vehicle_photos").select(photoColumns).eq("application_id", applicationId)
    .is("removed_at", null).neq("review_status", "rejected").order("sort_order", { ascending: true }).order("id", { ascending: true }).limit(1).maybeSingle();
  const photo = photoSchema.safeParse(firstPhoto.data);
  if (firstPhoto.error || !photo.success || photo.data.application_id !== applicationId) throw new Error("application_confirmation_data_unavailable");
  const download = await admin.storage.from("vehicle-photos").download(photo.data.storage_path);
  if (download.error || !download.data || download.data.size < 1 || download.data.size > 10 * 1024 * 1024) throw new Error("application_confirmation_data_unavailable");
  const image = await sharp(Buffer.from(await download.data.arrayBuffer()), { failOn: "error", limitInputPixels: 40_000_000 })
    .rotate().resize({ width: 1200, height: 900, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer();
  const [currentPhoto, currentSeller, currentApplication] = await Promise.all([
    admin.from("vehicle_photos").select(photoColumns).eq("id", photo.data.id).maybeSingle(),
    admin.from("seller_contacts").select("id,full_name,email").eq("id", seller.data.id).maybeSingle(),
    admin.from("applications").select("id,vehicle_id,seller_contact_id,public_reference").eq("id", applicationId).maybeSingle(),
  ]);
  const checkedPhoto = photoSchema.safeParse(currentPhoto.data), checkedSeller = sellerSchema.safeParse(currentSeller.data);
  const checkedApplication = applicationSchema.safeParse(currentApplication.data);
  if (currentPhoto.error || !checkedPhoto.success || checkedPhoto.data.id !== photo.data.id || checkedPhoto.data.application_id !== applicationId || checkedPhoto.data.storage_path !== photo.data.storage_path
    || currentSeller.error || !checkedSeller.success || checkedSeller.data.id !== seller.data.id || checkedSeller.data.email.toLowerCase() !== recipient.trim().toLowerCase()
    || currentApplication.error || !checkedApplication.success || checkedApplication.data.seller_contact_id !== seller.data.id || checkedApplication.data.vehicle_id !== application.data.vehicle_id) throw new Error("application_confirmation_not_eligible");
  return { ...buildApplicationConfirmationEmail({
    fullName: seller.data.full_name,
    reference: application.data.public_reference,
    vehicle: {
      registration: vehicle.data.registration_normalized, make: vehicle.data.make, model: vehicle.data.model,
      variant: vehicle.data.variant, year: vehicle.data.year, fuelType: vehicle.data.fuel_type, color: vehicle.data.color,
    },
    mileageKm: condition.data?.mileage_km ?? null,
    keyCount: condition.data?.key_count ?? null,
    hasPhoto: true,
  }, getAppUrl()), attachments: [{ filename: "auto.jpg", content_type: "image/jpeg", content_id: APPLICATION_PHOTO_CID, content: image.toString("base64") }] };
}

export async function loadApplicationConfirmationEmail(admin: SupabaseClient, applicationId: string, _payload: unknown, recipient: string) {
  try {
    return await loadContent(admin, applicationId, recipient);
  } catch (error) {
    if (error instanceof Error && /^application_confirmation_(invalid|not_eligible|data_unavailable)$/.test(error.message)) throw error;
    throw new Error("application_confirmation_data_unavailable");
  }
}
