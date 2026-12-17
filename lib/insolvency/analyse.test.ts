import { describe, expect, it } from "vitest";
import { analyse } from "./analyse";

const name = "Voorbeeld B.V.";

describe("brancheherkenning", () => {
  for (const [sector, stars, company, codes] of [
    ["Koeriersbedrijven", 5, "Voorbeeld Koeriersdienst", ["53.20.2", "53201"]],
    ["Installatiebedrijven", 5, "Voorbeeld Installatietechniek", ["4321", "43.22.2"]],
    ["Bouwbedrijven", 5, "Voorbeeld Bouwbedrijf", ["4120", "41.00.0", "4331"]],
    ["Autoverhuurbedrijven", 5, "Voorbeeld Autoverhuur", ["77111", "77.12"]],
    ["Schoonmaakbedrijven", 4, "Voorbeeld Schoonmaak", ["8121", "81.23.0"]],
    ["Beveiligingsbedrijven", 4, "Voorbeeld Beveiliging", ["8010", "80.01.0"]],
    ["Hoveniersbedrijven", 4, "Voorbeeld Hoveniers", ["8130", "81.30.1"]],
    ["Thuiszorgorganisaties", 4, "Voorbeeld Thuiszorg", ["88101", "86.94.2"]],
  ] as const) {
    it(`herkent ${sector} in de naam en met SBI 2008 en 2025`, () => {
      for (const input of [{ name: company }, ...codes.map(sbi => ({ name, sbi }))]) {
        expect(analyse(input)).toMatchObject({ sector, stars, relevant: true, vehicles: [], ownershipHint: "unknown" });
      }
    });
  }

  it("verkiest de branchecode boven de naam en de naam boven een beschrijving", () => {
    expect(analyse({ name: "Voorbeeld Bouw", sbi: "4321" }).sector).toBe("Installatiebedrijven");
    expect(analyse({ name: "Voorbeeld Bouw", summary: "De koerier is betaald." }).sector).toBe("Bouwbedrijven");
    expect(analyse({ name, summary: "Aanleg van tuinen en tuinonderhoud" }).stars).toBe(4);
    expect(analyse({ name, sbi: "81.30.2", report: "Machines verkocht. Geen leasecontracten." }))
      .toMatchObject({ relevant: false, score: 0, sector: null, stars: 0, saleHint: "unknown" });
  });
});

describe("wagenparksignalen", () => {
  it("bewaart alleen vaste labels, ook bij onbekende branche en PDF-afbrekingen", () => {
    const report = "Voorbeeldpersoon: WAGENPARK, bedrijfsauto’s, bestel-\nbussen en voertuigen. Twee bedrijfsauto's.";
    expect(analyse({ name, report })).toEqual({
      vehicles: ["wagenpark", "bedrijfsauto’s", "bestelbussen", "voertuigen"],
      saleHint: "unknown", ownershipHint: "unknown", score: 35, sector: null, stars: 0, relevant: true,
    });
  });

  it("onderscheidt bezit, lease en ontbrekende voertuigen zonder aannames bij ontkenning", () => {
    for (const [report, ownershipHint] of [
      ["Alle voertuigen zijn eigendom van de leasemaatschappij.", "lease"],
      ["Het wagenpark is volledig geleased.", "lease"],
      ["Twee eigen bedrijfswagens en drie leaseauto’s.", "mixed"],
      ["De voertuigen zijn eigendom van de vennootschap.", "owned"],
      ["Geen voertuigen aangetroffen.", "none"],
      ["De voertuigen zijn in eigendom bij derden.", "none"],
      ["Deze auto's behoren niet tot de boedel.", "none"],
      ["De bestelauto's zijn niet in eigendom.", "unknown"],
      ["Het wagenpark is niet geleased.", "unknown"],
      ["De inventaris wordt geleased. De auto's worden onderzocht.", "unknown"],
    ]) expect(analyse({ name, report }).ownershipHint).toBe(ownershipHint);
  });

  it("beoordeelt alleen verkoopinformatie bij voertuigen en geeft latere verslagen voorrang", () => {
    const summary = "Biedingen kunnen worden uitgebracht op twee bedrijfsauto’s.";
    expect(analyse({ name, summary }).saleHint).toBe("open");
    expect(analyse({ name, summary, report: "De bestelwagens zijn verkocht." }))
      .toMatchObject({ saleHint: "sold", relevant: true, score: 0 });
    for (const report of [
      "De voertuigen zijn niet meer te koop.", "De auto's zijn niet langer te koop.", "Het wagenpark is nog niet verkocht.",
      "Bestelwagens zullen worden verkocht.", "Inventaris verkocht. Twee bedrijfswagens aangetroffen.",
    ]) expect(analyse({ name, report }).saleHint).toBe("unknown");
  });

  it("zet concrete verkoop boven branche en verlaagt de prioriteit bij negatieve updates", () => {
    const sbi = "53202";
    expect(analyse({ name, sbi, report: "Vier eigen bestelbussen staan te koop." }).score).toBe(100);
    expect(analyse({ name, sbi }).score).toBe(25);
    expect(analyse({ name, sbi, report: "Alle voertuigen zijn geleased." }).score).toBe(10);
    expect(analyse({ name, sbi, report: "Er zijn geen voertuigen." }).score).toBe(0);
  });
});
