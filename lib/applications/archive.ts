import { z } from "zod";

export const ARCHIVE_WITHOUT_COMMENT = "Gearchiveerd zonder toelichting.";

export const archiveApplicationSchema = z.object({
  applicationId: z.string().uuid(),
  reason: z.string().trim().max(500).optional().default("").transform((value) => {
    if (!value) return ARCHIVE_WITHOUT_COMMENT;
    // The existing audit RPC requires at least ten Unicode characters.
    return Array.from(value).length < 10 ? `Toelichting: ${value}` : value;
  }),
});
