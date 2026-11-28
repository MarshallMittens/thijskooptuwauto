import { describe, expect, it } from "vitest";
import { ARCHIVE_WITHOUT_COMMENT, archiveApplicationSchema } from "./archive";

const applicationId = "10000000-0000-0000-0000-000000000001";

describe("optional archive comment", () => {
  it.each([undefined, "", "   "])("accepts no comment (%s) and records that none was provided", (reason) => {
    const parsed = archiveApplicationSchema.parse({ applicationId, reason });
    expect(parsed.reason).toBe(ARCHIVE_WITHOUT_COMMENT);
    expect(Array.from(parsed.reason).length).toBeGreaterThanOrEqual(10);
  });

  it("accepts a short note without imposing a minimum on the user", () => {
    const parsed = archiveApplicationSchema.parse({ applicationId, reason: "  Dubbel  " });
    expect(parsed.reason).toBe("Toelichting: Dubbel");
  });

  it("counts Unicode characters according to the existing database bound", () => {
    const parsed = archiveApplicationSchema.parse({ applicationId, reason: "👍👍👍👍👍" });
    expect(parsed.reason).toBe("Toelichting: 👍👍👍👍👍");
    expect(Array.from(parsed.reason).length).toBeGreaterThanOrEqual(10);
  });

  it("preserves a complete comment, including one at the 500-character limit", () => {
    const reason = "x".repeat(500);
    expect(archiveApplicationSchema.parse({ applicationId, reason }).reason).toBe(reason);
  });

  it("rejects overlong and non-text input", () => {
    for (const reason of ["x".repeat(501), 123, null, { reason: "test" }]) {
      expect(archiveApplicationSchema.safeParse({ applicationId, reason }).success).toBe(false);
    }
  });

  it("still requires a valid application identifier", () => {
    expect(archiveApplicationSchema.safeParse({ applicationId: "invalid", reason: "" }).success).toBe(false);
  });
});
