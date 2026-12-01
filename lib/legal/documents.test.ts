import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LEGAL_DOWNLOAD, LEGAL_TEXT, LEGAL_VERSION, terms, privacy } from "./documents";

describe("de voorwaardenversie bij aanvraag en download",()=>{
  it("biedt exact dezelfde tekst duurzaam als download aan",()=>{
    expect(readFileSync(`public${LEGAL_DOWNLOAD}`,"utf8")).toBe(LEGAL_TEXT);
    expect(LEGAL_DOWNLOAD).toContain(LEGAL_VERSION);
  });
  it("publiceert de nieuwe versie zonder de gemarkeerde zin en behoudt de vorige download",()=>{
    expect(LEGAL_VERSION).toBe("2026-12-01");
    expect(terms.find(([heading])=>heading==="3. Onze rol")?.[1]).not.toContain("dezelfde partij wordt niet ongemerkt");
    expect(terms.find(([heading])=>heading==="3. Onze rol")?.[1]).toContain("Wij mogen niet zonder afzonderlijke machtiging namens de verkoper een koop sluiten.");
    expect(readFileSync("public/juridisch/voorwaarden-en-privacy-2026-11-30.txt","utf8")).toContain("dezelfde partij wordt niet ongemerkt als onafhankelijke bemiddelaar voorgesteld.");
  });
  it("behoudt gratis aanmelding, aparte koop en privacygrondslagen",()=>{
    expect(terms).toHaveLength(18);
    expect(privacy).toHaveLength(10);
    for(const text of ["53076559", "14 dagen", "geen verkoopovereenkomst", "uitdrukkelijke prijsafspraak", "gerechtvaardigd belang", "binnen één maand"]) expect(LEGAL_TEXT).toContain(text);
  });
});
