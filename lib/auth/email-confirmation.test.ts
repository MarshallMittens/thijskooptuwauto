import { describe, expect, it } from "vitest";
import { resolveEmailConfirmationDestination } from "./email-confirmation";

const origin = "https://www.example.test";
const reference = "a".repeat(24);
const redirectTo = (next: string, base = origin) => `${base}/auth/callback?${new URLSearchParams({ next })}`;

describe("bestemming van een beveiligde e-maillink", () => {
  it("behoudt dealerregistratie en wachtwoordherstel op de juiste route", () => {
    expect(resolveEmailConfirmationDestination("email", redirectTo("/dealer/registreren"), origin)).toBe("/dealer/registreren");
    expect(resolveEmailConfirmationDestination("recovery", redirectTo("/wachtwoord-wijzigen"), origin)).toBe("/wachtwoord-wijzigen");
  });

  it("behoudt uitsluitend de gevalideerde aanvraagreferentie voor dossierkoppeling", () => {
    const next = `/mijn-aanvraag/activeren?referentie=${reference}`;
    expect(resolveEmailConfirmationDestination("email", redirectTo(next), origin)).toBe(next);
  });

  it.each([null, `${origin}/`, `${origin}/auth/callback`])("gebruikt een vaste terugval zonder aangeleverde bestemming: %s", target => {
    expect(resolveEmailConfirmationDestination("email", target, origin)).toBe("/dealer/registreren");
    expect(resolveEmailConfirmationDestination("recovery", target, origin)).toBe("/wachtwoord-wijzigen");
  });

  it.each([
    redirectTo("/dealer/registreren", "https://evil.example.test"),
    redirectTo("/dealer/registreren", "http://www.example.test"),
    `https://evil@www.example.test/auth/callback?next=/dealer/registreren`,
    `${origin}/unrelated?next=/dealer/registreren`,
    `${origin}/auth/callback?next=/dealer/registreren#secret`,
    redirectTo("//evil.example.test"), redirectTo("/\\evil.example.test"),
    redirectTo("https://evil.example.test"), redirectTo("/beheer"), redirectTo("/wachtwoord-wijzigen"),
    redirectTo("/mijn-aanvraag/activeren?referentie=ongeldig"),
    redirectTo(`/mijn-aanvraag/activeren?referentie=${reference}&extra=1`),
    redirectTo(`/mijn-aanvraag/activeren?referentie=${reference}#extra`),
    "geen-url",
  ])("weigert een afwijkende origin, onbekende route of ongeldige aanvraag: %s", target => {
    expect(resolveEmailConfirmationDestination("email", target, origin)).toBeNull();
  });

  it("kan een herstelmail niet voor accountbevestiging of een andere bestemming inzetten", () => {
    expect(resolveEmailConfirmationDestination("recovery", redirectTo("/dealer/registreren"), origin)).toBeNull();
    expect(resolveEmailConfirmationDestination("recovery", redirectTo(`/mijn-aanvraag/activeren?referentie=${reference}`), origin)).toBeNull();
  });
});
