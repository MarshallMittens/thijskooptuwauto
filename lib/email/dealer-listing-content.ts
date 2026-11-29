import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import sharp from "sharp";
import { z } from "zod";

import { getAppUrl } from "@/lib/config/app-url";
import { buildDealerListingEmail, DEALER_LISTING_PHOTO_CID } from "@/lib/email/dealer-listing-template";

const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const uuid = z.string().uuid().transform(value => value.toLowerCase());
const notificationSchema = z.object({
  event_type: z.literal("listing.published"), entity_type: z.literal("listing"),
  entity_id: uuid, recipient: z.string().trim().email(), payload: z.object({ listing_id: uuid }),
  idempotency_key: z.string(),
});
const listingSchema = z.object({ id: uuid, application_id: uuid, vehicle_revision_id: uuid, status: z.literal("published") });
const applicationSchema = z.object({
  id: uuid, approved_at: z.string().datetime({ offset: true }), approved_by: uuid,
  archived_at: z.null(), sold_at: z.null(),
});
const companySchema = z.object({ id: uuid, status: z.literal("approved"), email: z.string().trim().email() });
const roundSchema = z.object({
  id: uuid, listing_id: uuid, status: z.literal("active"), outcome_status: z.literal("pending"),
  starts_at: z.string().datetime({ offset: true }), ends_at: z.string().datetime({ offset: true }),
});
const snapshotSchema = z.object({
  vehicle: z.object({
    registration: z.string().trim().min(1).max(16), make: z.string().nullable(), model: z.string().nullable(),
    variant: z.string().nullable(), year: z.number().int().nullable(), fuelType: z.string().nullable(), color: z.string().nullable(),
  }),
  condition: z.object({ mileageKm: z.number().int().nonnegative().nullable() }),
});
const revisionSchema = z.object({ id: uuid, snapshot: snapshotSchema });
const photoSchema = z.object({
  id: uuid, application_id: uuid, vehicle_revision_id: uuid, review_status: z.literal("approved"), removed_at: z.null(),
  storage_path: z.string().min(1).max(1024).regex(/^[a-zA-Z0-9_./-]+$/).refine(value => !value.startsWith("/") && !value.split("/").includes("..")),
  media_type: z.enum(["image/jpeg", "image/png", "image/webp"]), size_bytes: z.number().int().positive().max(MAX_PHOTO_BYTES),
});

type DealerListingNotification = {
  event_type: string; entity_type: string; entity_id: string; recipient: string; payload: unknown; idempotency_key: string;
};

async function loadContent(admin: SupabaseClient, notification: DealerListingNotification) {
  const parsed = notificationSchema.safeParse(notification);
  if (!parsed.success) throw new Error("dealer_listing_invalid_notification");
  const segments = parsed.data.idempotency_key.split(":");
  const companyId = uuid.safeParse(segments[2]);
  const keyListingId = uuid.safeParse(segments[1]);
  if (segments.length !== 3 || segments[0] !== "listing.published" || !companyId.success || !keyListingId.success || keyListingId.data !== parsed.data.entity_id || parsed.data.payload.listing_id !== parsed.data.entity_id) {
    throw new Error("dealer_listing_invalid_notification");
  }
  const listingId = parsed.data.entity_id;
  const listingResult = await admin.from("listings").select("id,application_id,vehicle_revision_id,status").eq("id", listingId).maybeSingle();
  const listing = listingSchema.safeParse(listingResult.data);
  if (listingResult.error || !listing.success || listing.data.id !== listingId) throw new Error("dealer_listing_not_eligible");

  const applicationResult = await admin.from("applications").select("id,approved_at,approved_by,archived_at,sold_at").eq("id", listing.data.application_id).maybeSingle();
  const application = applicationSchema.safeParse(applicationResult.data);
  if (applicationResult.error || !application.success || application.data.id !== listing.data.application_id) throw new Error("dealer_listing_not_eligible");
  const companyResult = await admin.from("companies").select("id,status,email").eq("id", companyId.data).maybeSingle();
  const company = companySchema.safeParse(companyResult.data);
  if (companyResult.error || !company.success || company.data.id !== companyId.data || company.data.email.toLowerCase() !== parsed.data.recipient.toLowerCase()) throw new Error("dealer_listing_not_eligible");

  // Do not fall back to an older active round when the newest round has ended.
  const roundResult = await admin.from("bid_rounds").select("id,listing_id,status,outcome_status,starts_at,ends_at")
    .eq("listing_id", listingId).neq("status", "cancelled").order("created_at", { ascending: false }).order("id", { ascending: false }).limit(1).maybeSingle();
  const round = roundSchema.safeParse(roundResult.data);
  const now = Date.now();
  if (roundResult.error || !round.success || round.data.listing_id !== listingId || Date.parse(round.data.starts_at) > now || Date.parse(round.data.ends_at) <= now) throw new Error("dealer_listing_not_eligible");

  const revisionResult = await admin.from("vehicle_revisions").select("id,snapshot").eq("id", listing.data.vehicle_revision_id).maybeSingle();
  const revision = revisionSchema.safeParse(revisionResult.data);
  if (revisionResult.error || !revision.success || revision.data.id !== listing.data.vehicle_revision_id) throw new Error("dealer_listing_revision_unavailable");
  const photoResult = await admin.from("vehicle_photos")
    .select("id,application_id,vehicle_revision_id,review_status,removed_at,storage_path,media_type,size_bytes")
    .eq("application_id", listing.data.application_id).eq("vehicle_revision_id", listing.data.vehicle_revision_id)
    .eq("review_status", "approved").is("removed_at", null).order("sort_order", { ascending: true }).order("id", { ascending: true }).limit(1).maybeSingle();
  const photo = photoSchema.safeParse(photoResult.data);
  if (photoResult.error || !photo.success || photo.data.application_id !== listing.data.application_id || photo.data.vehicle_revision_id !== listing.data.vehicle_revision_id) throw new Error("dealer_listing_photo_unavailable");

  // No private file is downloaded until publication, approval, recipient and live round checks pass.
  let image: Buffer;
  try {
    const download = await admin.storage.from("vehicle-photos").download(photo.data.storage_path);
    if (download.error || !download.data || download.data.size < 1 || download.data.size > MAX_PHOTO_BYTES) throw new Error();
    const input = Buffer.from(await download.data.arrayBuffer());
    if (input.length < 1 || input.length > MAX_PHOTO_BYTES) throw new Error();
    const pipeline = sharp(input, { failOn: "error", limitInputPixels: 40_000_000 });
    const metadata = await pipeline.metadata();
    const formats = { "image/jpeg": "jpeg", "image/png": "png", "image/webp": "webp" };
    if (metadata.format !== formats[photo.data.media_type]) throw new Error();
    image = await pipeline.rotate().resize({ width: 1200, height: 900, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer();
    if (!image.length || image.length > MAX_PHOTO_BYTES) throw new Error();
  } catch {
    throw new Error("dealer_listing_photo_unavailable");
  }
  // Downloading and normalizing are awaited work. Recheck revocable permissions after them.
  const [currentListingResult, currentApplicationResult, currentCompanyResult, currentPhotoResult, currentRoundResult] = await Promise.all([
    admin.from("listings").select("id,application_id,vehicle_revision_id,status").eq("id", listingId).maybeSingle(),
    admin.from("applications").select("id,approved_at,approved_by,archived_at,sold_at").eq("id", listing.data.application_id).maybeSingle(),
    admin.from("companies").select("id,status,email").eq("id", companyId.data).maybeSingle(),
    admin.from("vehicle_photos").select("id,application_id,vehicle_revision_id,review_status,removed_at,storage_path,media_type,size_bytes").eq("id", photo.data.id).maybeSingle(),
    admin.from("bid_rounds").select("id,listing_id,status,outcome_status,starts_at,ends_at")
      .eq("listing_id", listingId).neq("status", "cancelled").order("created_at", { ascending: false }).order("id", { ascending: false }).limit(1).maybeSingle(),
  ]);
  const currentListing = listingSchema.safeParse(currentListingResult.data);
  const currentApplication = applicationSchema.safeParse(currentApplicationResult.data);
  const currentCompany = companySchema.safeParse(currentCompanyResult.data);
  const currentRound = roundSchema.safeParse(currentRoundResult.data);
  const finalNow = Date.now();
  if (currentListingResult.error || !currentListing.success || currentListing.data.id !== listingId || currentListing.data.application_id !== listing.data.application_id || currentListing.data.vehicle_revision_id !== listing.data.vehicle_revision_id
    || currentApplicationResult.error || !currentApplication.success || currentApplication.data.id !== application.data.id
    || currentCompanyResult.error || !currentCompany.success || currentCompany.data.id !== companyId.data || currentCompany.data.email.toLowerCase() !== parsed.data.recipient.toLowerCase()
    || currentRoundResult.error || !currentRound.success || currentRound.data.id !== round.data.id || currentRound.data.listing_id !== listingId || Date.parse(currentRound.data.starts_at) > finalNow || Date.parse(currentRound.data.ends_at) <= finalNow || Date.parse(currentRound.data.ends_at) !== Date.parse(round.data.ends_at)) {
    throw new Error("dealer_listing_not_eligible");
  }
  const currentPhoto = photoSchema.safeParse(currentPhotoResult.data);
  if (currentPhotoResult.error || !currentPhoto.success || currentPhoto.data.id !== photo.data.id || currentPhoto.data.application_id !== listing.data.application_id || currentPhoto.data.vehicle_revision_id !== listing.data.vehicle_revision_id || currentPhoto.data.storage_path !== photo.data.storage_path || currentPhoto.data.media_type !== photo.data.media_type || currentPhoto.data.size_bytes !== photo.data.size_bytes) {
    throw new Error("dealer_listing_photo_unavailable");
  }
  const details = revision.data.snapshot;
  return {
    ...buildDealerListingEmail({ listingId, vehicle: details.vehicle, mileageKm: details.condition.mileageKm, endsAt: round.data.ends_at }, getAppUrl()),
    attachments: [{ filename: "auto.jpg", content_type: "image/jpeg", content_id: DEALER_LISTING_PHOTO_CID, content: image.toString("base64") }],
  };
}

export async function loadDealerListingEmail(admin: SupabaseClient, notification: DealerListingNotification) {
  try {
    return await loadContent(admin, notification);
  } catch (error) {
    if (error instanceof Error && /^dealer_listing_(invalid_notification|not_eligible|revision_unavailable|photo_unavailable)$/.test(error.message)) throw error;
    throw new Error("dealer_listing_content_unavailable");
  }
}
