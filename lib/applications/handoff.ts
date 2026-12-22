import { z } from "zod";
import { MAX_CUSTOM_OPTIONS, MAX_CUSTOM_OPTION_LENGTH } from "@/lib/applications/vehicle-options";

const note = z.string().max(2000);
const short = z.string().max(160);
const rating = z.string().regex(/^[1-5]$/);

// Preserve the editable fields, not just the combined strings sent at final submission.
export const handoffPayload = z.object({
  vehicle: z.object({
    registration: z.string().regex(/^[A-Z0-9]{6,8}$/),
    make: short.min(1), model: short.min(1), variant: short, year: short,
    fuelType: short, color: short, vehicleType: short,
  }).strict(),
  condition: z.object({
    mileageKm: z.string().regex(/^\d+$/).refine((value) => Number(value) <= 3000000),
    keyCount: z.string().regex(/^\d+$/).refine((value) => Number(value) <= 10),
    exteriorRating: rating, interiorRating: rating, interiorNotes: note,
    transport: z.enum(["zelf brengen", "transport regelen (kosten in overleg)", "in overleg"]),
    options: z.array(short).max(18),
    customOptions: z.array(z.string().max(MAX_CUSTOM_OPTION_LENGTH)).max(MAX_CUSTOM_OPTIONS),
    batteryCapacity: short, tireDepth: short, brakeCondition: short, damageHistory: short,
    damageDescription: note, damageNotes: note, technicalIssues: note, technicalNotes: note,
    maintenanceDescription: note, maintenanceNotes: note, smokeOrPets: short,
    maintenanceRecords: short, vatStatus: short, privatelyDriven: short, remarks: note,
  }).strict(),
}).strict();

const attempt = z.string().uuid();
const token = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
export const handoffRequest = z.discriminatedUnion("action", [
  z.object({ action: z.literal("issue"), attempt, payload: handoffPayload }).strict(),
  z.object({ action: z.literal("claim"), token }).strict(),
  z.object({ action: z.literal("status"), token, attempt }).strict(),
  z.object({ action: z.literal("cancel"), token, attempt }).strict(),
]);
