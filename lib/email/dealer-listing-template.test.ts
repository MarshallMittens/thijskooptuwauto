import { describe, expect, it } from "vitest";
import { buildDealerListingEmail, DEALER_LISTING_PHOTO_CID, type DealerListingEmailDetails } from "./dealer-listing-template";

const details: DealerListingEmailDetails = {
  listingId: "12345678-1234-4234-8234-123456789012",
  vehicle: { registration: "12AB34", make: "Volkswagen", model: "Golf", variant: "Comfortline", year: 2021, fuelType: "Benzine", color: "Blauw" },
  mileageKm: 85000,
  endsAt: "2026-11-30T13:00:00Z",
};

describe("dealermail voor een goedgekeurde beschikbare auto", () => {
  it("toont de ingesloten foto, auto, kenteken en goedkeuring met een beveiligde dealerlink", () => {
    const result = buildDealerListingEmail(details, "https://www.example.test");
    expect(result.html).toContain('src="https://www.example.test/tkua-logo.png"');
    expect(result.html).toContain(`src="cid:${DEALER_LISTING_PHOTO_CID}"`);
    expect(result.html).not.toContain("/storage/");
    expect(result.subject).toContain("Volkswagen Golf");
    expect(result.subject).toContain("12-AB-34");
    for (const value of ["Deze auto is beschikbaar", "Thijs heeft deze aanvraag goedgekeurd", "Volkswagen", "Golf", "12-AB-34", "Comfortline", "2021", "Benzine", "Blauw", "85.000 km", "Thijs Bongers"]) {
      expect(result.html).toContain(value);
      expect(result.text).toContain(value);
    }
    const target = `https://www.example.test/dealer/aanbod/${details.listingId}`;
    expect(result.html).toContain(`href="${target}"`);
    expect(result.text).toContain(target);
    expect(result.html).not.toContain("/mijn-aanvraag");
    expect(result.html).not.toContain("/beheer/");
    expect(result.text).not.toContain("24 uur");
  });

  it("vermeldt de vaste sluiting in Nederlandse tijd in plaats van een nieuwe termijn te beloven", () => {
    const result = buildDealerListingEmail(details, "https://www.example.test");
    expect(result.html).toContain("14:00");
    expect(result.text).toContain("14:00");
    expect(result.html).toContain("Nederlandse tijd");
    expect(result.text).toContain("Bieden tot:");
  });

  it("escapet gegevens in HTML en voorkomt regelsprongen in het onderwerp", () => {
    const result = buildDealerListingEmail({
      ...details,
      vehicle: { ...details.vehicle, make: 'Merk\r\n<script>alert("x")</script>', model: '<img src=x onerror="alert(1)">', variant: "Uitvoering & details" },
    }, "https://www.example.test");
    expect(result.html).not.toContain("<script>");
    expect(result.html).not.toContain("<img src=x");
    expect(result.html).toContain("&lt;script&gt;");
    expect(result.html).toContain("&lt;img src=x");
    expect(result.html).toContain("Uitvoering &amp; details");
    expect(result.subject).not.toMatch(/[\r\n]/);
  });

  it("laat onbekende velden weg en houdt nul kilometer zichtbaar", () => {
    const result = buildDealerListingEmail({ ...details, vehicle: { ...details.vehicle, variant: null, year: null, fuelType: null, color: null }, mileageKm: 0 }, "https://www.example.test");
    for (const label of ["Uitvoering:", "Bouwjaar:", "Brandstof:", "Kleur:"]) expect(result.text).not.toContain(label);
    expect(result.text).toContain("Kilometerstand: 0 km");
    expect(result.html).toContain("0 km");
    expect(result.html).not.toContain("undefined");
    expect(result.html).not.toContain(">null<");
    const unknownMileage = buildDealerListingEmail({ ...details, mileageKm: null }, "https://www.example.test");
    expect(unknownMileage.text).not.toContain("Kilometerstand:");
  });
});
