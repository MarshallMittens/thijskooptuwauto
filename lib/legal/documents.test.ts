import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LEGAL_DOWNLOAD, LEGAL_TEXT, LEGAL_VERSION, terms, privacy } from "./documents";

describe("de voorwaardenversie bij aanvraag en download",()=>{
  it("biedt exact dezelfde tekst duurzaam als download aan",()=>{
    expect(readFileSync(`public${LEGAL_DOWNLOAD}`,"utf8")).toBe(LEGAL_TEXT);
    expect(LEGAL_DOWNLOAD).toContain(LEGAL_VERSION);
  });
  it("behoudt gratis aanmelding, aparte koop en privacygrondslagen",()=>{
    expect(terms).toHaveLength(18);
    expect(privacy).toHaveLength(10);
    for(const text of ["53076559", "14 dagen", "geen verkoopovereenkomst", "uitdrukkelijke prijsafspraak", "gerechtvaardigd belang", "binnen één maand"]) expect(LEGAL_TEXT).toContain(text);
  });
});
