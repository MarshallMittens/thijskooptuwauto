import { describe, expect, it } from "vitest";
import { vehicleLotLabel } from "./vehicle-lot";

describe("voertuigen in afzonderlijke kaveltitels", () => {
  it("herkent ook ingekorte titels in gemengde veilingen en geeft alleen vaste labels", () => {
    for (const [title, label] of [
      ["Mercedes-Benz - Sprinter - 315 2....", "Mercedes-Benz Sprinter"],
      ["Mercedes‑Benz – Sprinter – 316 CDI …", "Mercedes-Benz Sprinter"],
      ["MERCEDES eSprinter bedrijfswagen 2024", "Mercedes-Benz Sprinter"],
      ["Mercedes Vito kenteken XX-TEST-0, fictieve eigenaar", "Mercedes-Benz Vito"],
      ["Kavel 123 · VW Transporter T6 met bedrijfswageninrichting", "Volkswagen Transporter"],
      ["Citroën ë-Berlingo XL", "Citroën Berlingo"],
      ["Ford - Transit Custom 2.0 TDCI", "Ford Transit Custom"],
      ["RENAULT Master L3H2, inclusief trekhaak", "Renault Master"],
      ["DAF XF 480 4x2", "DAF XF"],
      ["Bedrijfsauto Dacia Dokker", "Dacia Dokker"],
      ["Volvo FH16", "Vrachtwagen"],
      ["Scania R450 6x2", "Vrachtwagen"],
      ["Volkswagen ID.3 Pro", "Volkswagen ID.3"],
      ["Škoda – Octavia Combi", "Škoda Octavia"],
      ["Tesla Model Y Long Range", "Tesla Model Y"],
    ]) expect(vehicleLotLabel(title)).toBe(label);
  });

  it("herkent duidelijke Nederlandse voertuigtypen bij een onbekend model", () => {
    for (const [title, label] of [
      ["Twee elektrische bestelbusjes", "Bestelwagen"],
      ["Bestel-auto, diesel", "Bestelwagen"],
      ["Bedrijfsvoertuig met imperiaal", "Bedrijfswagen"],
      ["Bakwagen laadklep", "Bedrijfswagen"],
      ["Personenauto’s", "Personenauto"],
      ["9-persoons personenbus", "Personenbus"],
      ["Vrachtwagen 12 ton", "Vrachtwagen"],
      ["Trekker met oplegger", "Vrachtwagen"],
    ]) expect(vehicleLotLabel(title)).toBe(label);
  });

  it("negeert onderdelen, accessoires, speelgoed en gereedschap voor voertuigen", () => {
    for (const title of [
      "Mercedes-Benz Sprinter onderdelen", "Winterbanden VW Transporter", "Ford Transit velgen",
      "Mercedes-Benz Sprinter - rechter schuifdeur", "Mercedes Vito koplamp", "DAF XF buitenspiegel",
      "Trekhaak voor bedrijfswagen", "Imperiaal Fiat Ducato", "Mercedes Sprinter motorblok",
      "Set gereedschap voor vrachtwagen", "Diagnoseapparaat geschikt voor Ford Transit",
      "Schaalmodel Volvo FH", "Mercedes Sprinter 1:43", "LEGO Volkswagen T6",
      "Miniatuur bestelbus", "Speelgoed vrachtwagen", "Lego met personenauto",
    ]) expect(vehicleLotLabel(title)).toBeNull();
  });

  it("maakt van een losse merknaam, stuk materieel of onvolledig woord geen voertuigmelding", () => {
    for (const title of [
      "Mercedes-Benz", "Sprinter", "Ford", "Transporter", "Toyota heftruck", "Volvo wiellader",
      "Vrachtwagen aanhanger", "Truck trailer", "VW Caddy aanhangwagen", "Kraan", "Pallettruck",
      "MAN gereedschapskist", "Mitsubishi airco", "Master bouwdroger", "Bestelbusinrichting",
      "Ladder", "Renault Masterclass", "", "  ", "x".repeat(513) + " personenauto",
    ]) expect(vehicleLotLabel(title)).toBeNull();
  });
});
