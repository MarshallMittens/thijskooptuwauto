import { describe, expect, it } from "vitest";
import { active, canRecordBid, promising, secureLink, type Dossier } from "./model";
import type { SourceCase } from "./provider";
import { scanKey, sourceChanges, startDay } from "./signals";

const now = "2026-12-17T06:00:00Z";
const row: SourceCase = {
  id: "fake", number: "F.00/26/101", name: "Fictief Bouwbedrijf B.V.", city: null, sbi: null,
  curator: null, url: "https://example.test/dossier", declared: "2026-12-01",
  terminated: null, lastReport: "2026-12-16", reportCount: 1,
};
const text = "Drie bestelbussen in eigendom staan te koop.";
const original = {
  ...sourceChanges(row, undefined, text, now), stage: "contacted", ownership: "unknown", evidence: null,
  seen_at: now, mailed_at: now, curator_id: null,
} as Dossier;

describe("dossiers en signalen", () => {
  it("herkent ook voertuigen buiten de branchefilter en bewaart de tekst niet", () => {
    const other = { ...row, name: "Fictief B.V." };
    expect(sourceChanges(other, undefined, null, now)).toBeNull();
    const changes = sourceChanges(other, undefined, text, now);
    expect(changes).toMatchObject({ vehicles: ["bestelbussen"], ownership_hint: "owned", sale_hint: "open" });
    expect(JSON.stringify(changes)).not.toContain(text);
  });
  it("overschrijft bij herhaling geen eigendom, historie of melding", () => {
    for (const report of [null, text, "Geen nieuwe informatie."]) {
      const changes = sourceChanges(row, original, report, now);
      expect(changes).toMatchObject({ sale_hint: "open", ownership_hint: "owned" });
      for (const key of ["ownership", "evidence", "stage", "seen_at", "signal_at", "mailed_at"]) {
        expect(changes).not.toHaveProperty(key);
      }
    }
    expect(sourceChanges(row, { ...original, source_id: null }, text, now)).toBeNull();
  });
  it("werkt een verkoop bij en houdt lease of beëindiging uit de kansrijke selectie", () => {
    const sold = sourceChanges(row, original, "De bestelbussen zijn verkocht.", now);
    expect(sold).toMatchObject({ sale_hint: "sold", seen_at: null, mailed_at: null });
    expect(promising({ ...original, ...sold })).toBe(false);
    expect(promising({ ...original, ownership: "lease" })).toBe(false);
    const ended = { ...row, terminated: "2026-12-16" };
    expect(sourceChanges(ended, undefined, null, now)).toBeNull();
    expect(active({ ...original, ...sourceChanges(ended, original, null, now) })).toBe(false);
  });
  it("accepteert voor biedregistratie alleen bevestigd eigendom met onderbouwing", () => {
    expect(promising(original)).toBe(true);
    expect(canRecordBid(original)).toBe(false);
    expect(canRecordBid({ ...original, ownership: "owned" })).toBe(false);
    expect(canRecordBid({ ...original, ownership: "mixed", evidence: "Bevestigd per brief" })).toBe(true);
    expect(canRecordBid({ ...original, stage: "closed", ownership: "owned", evidence: "OK" })).toBe(false);
  });
  it("onderscheidt een nieuw verslag en een andere licentiemodus", () => {
    expect(scanKey(row, true)).not.toBe(scanKey(row, false));
    expect(scanKey(row, true)).not.toBe(scanKey({ ...row, reportCount: 2 }, true));
    expect(startDay(new Date(now), "2026-12-16T23:10:00Z")).toBe("2026-12-14");
    expect(startDay(new Date(now), now, "2026-12-08")).toBe("2026-12-08");
    expect(startDay(new Date(now), now, "2025-01-01")).toBe("2026-11-17");
  });
  it("gebruikt een beschikbare samenvatting alleen als signaal", () => {
    const summary = "Er zijn vier bestelbussen.";
    const patch = sourceChanges({ ...row, name: "Fictief B.V.", summary, lastReport: null }, undefined, null, now);
    expect(patch).toMatchObject({ vehicles: ["bestelbussen"] });
    expect(JSON.stringify(patch)).not.toContain(summary);
  });
  it("weigert uitvoerbare links en verborgen gebruikersnamen", () => {
    expect(secureLink("javascript:alert(1)")).toBeNull();
    expect(secureLink("https://example.test@other.test/")).toBeNull();
    expect(secureLink("https://example.test/")).toBe("https://example.test/");
  });
});
