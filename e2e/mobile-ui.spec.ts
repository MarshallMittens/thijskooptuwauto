import path from "node:path";
import { expect, test } from "@playwright/test";

async function expectNoHorizontalOverflow(page: import("@playwright/test").Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}

for (const width of [320, 390]) {
test.describe(`${width} pixels breed`, () => {
test.use({ viewport: { width, height: width === 320 ? 568 : 844 }, reducedMotion: "reduce" });

test("mobiel hoofdmenu is compact, bedienbaar en sluit na navigatie", async ({ page }) => {
  await page.goto("/");
  expect((await page.locator("header").boundingBox())!.height).toBeLessThan(90);
  const menu = page.getByLabel("Hoofdmenu", { exact: true });
  await menu.click();
  const navigation = page.getByRole("navigation", { name: "Mobiele hoofdnavigatie" });
  await expect(navigation.getByRole("link", { name: "Voor bedrijven: inloggen" })).toHaveAttribute("href", "/inloggen?returnTo=%2Fdealer");
  await page.keyboard.press("Escape");
  await expect(navigation).not.toBeVisible();
  await expect(menu).toBeFocused();
  await menu.click();
  await page.mouse.click(5, 300);
  await expect(navigation).not.toBeVisible();
  await menu.click();
  await navigation.getByRole("link", { name: "Contact", exact: true }).click();
  await expect(page).toHaveURL(/\/contact$/);
  await expect(page.getByRole("navigation", { name: "Mobiele hoofdnavigatie" })).not.toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test("mobiele aanmelding past in alle zes stappen en toont de geselecteerde foto", async ({ page }) => {
  let submissions = 0;
  await page.route("**/api/analytics/form-start", route => route.fulfill({ status: 204 }));
  await page.route("**/api/rdw", route => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ found: true, vehicle: { make: "VOORBEELD", model: "Testauto", year: "2008", fuelType: "Benzine", color: "Grijs" } }) }));
  await page.route("**/api/applications/**", route => { submissions++; return route.abort(); });
  await page.goto("/auto-aanmelden");
  await expect(page.getByText("Stap 1 van 6", { exact: true })).toBeVisible();
  const registration = page.getByRole("textbox", { name: "Kenteken", exact: true });
  const plate = registration.locator("..");
  await expect(plate.getByText("NL", { exact: true })).toBeVisible();
  const bounds = (await plate.boundingBox())!;
  expect(bounds.height).toBeCloseTo(bounds.width * 11 / 52, 1);
  await registration.fill("aa11bb");
  await expect(registration).toHaveValue("AA-11-BB");
  await page.evaluate(() => document.fonts.ready);
  expect(await registration.evaluate(input => input.scrollWidth <= input.clientWidth)).toBe(true);
  await page.getByRole("button", { name: "Gegevens ophalen" }).click();
  await expect(page.getByText("Stap 2 van 6", { exact: true })).toBeVisible();
  await expect(page.getByText("Nog slechts 4 stappen voor een volledige aanvraag.", { exact: false })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await page.getByRole("button", { name: "Volgende", exact: true }).click();
  await expect(page.getByText("Bedankt zover! U bent over de helft van de aanvraag!", { exact: false })).toBeVisible();
  await page.getByLabel("Kilometerstand", { exact: true }).fill("90000");
  await page.getByRole("group", { name: "Staat buitenkant", exact: true }).getByRole("button", { name: "Normale gebruikssporen", exact: true }).click();
  await page.getByRole("group", { name: "Staat interieur", exact: true }).getByRole("button", { name: "Zo goed als nieuw", exact: true }).click();
  await page.getByRole("button", { name: "Volgende", exact: true }).click();
  await expect(page.locator(".application-wizard").getByRole("alert")).toHaveText("Maak een keuze bij ophalen of brengen.");
  await expect(page.getByText("Stap 3 van 6", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Transport regelen (kosten in overleg)", exact: true }).click();
  await expect(page.locator(".application-wizard").getByRole("alert")).toHaveCount(0);
  await expectNoHorizontalOverflow(page);
  await page.getByRole("button", { name: "Volgende", exact: true }).click();
  await expect(page.getByText("Nog slechts 2 stappen voor een volledige aanvraag.", { exact: false })).toBeVisible();
  await expect(page.locator("#handoff-title")).toHaveCount(0);
  await expect(page.locator("#camera-photo")).toHaveAttribute("capture", "environment");
  await page.locator("#camera-photo").setInputFiles(path.resolve("public/photo-angles/front-left.png"));
  await expect(page.getByRole("img", { name: /^Geselecteerde foto:/ })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await page.getByRole("button", { name: "Volgende", exact: true }).click();
  await expect(page.getByText("Nog slechts 1 stap voor een volledige aanvraag.", { exact: false })).toBeVisible();
  await page.locator("#fullName").fill("Fictieve Testpersoon");
  await page.locator("#email").fill("mobiele-test@example.test");
  await page.locator("#phone").fill("0612345678");
  await page.locator("#postalCode").fill("1234AB");
  await expectNoHorizontalOverflow(page);
  await page.getByRole("button", { name: "Volgende", exact: true }).click();
  await expect(page.getByText("Stap 6 van 6", { exact: true })).toBeVisible();
  await expect(page.getByText("Bijna klaar! Controleer je gegevens en verstuur je aanvraag.", { exact: true })).toBeVisible();
  const confirmationHeading = page.getByRole("heading", { name: "Bevestigen", exact: true });
  await expect(confirmationHeading).toBeFocused();
  await expect.poll(() => page.evaluate(() => {
    const header = document.querySelector("header")!.getBoundingClientRect();
    const wizard = document.querySelector(".application-wizard")!.getBoundingClientRect();
    const decoration = document.querySelector("header [data-header-decoration]")?.getBoundingClientRect().height ?? 0;
    return wizard.top >= header.bottom - 1 && wizard.top <= header.bottom + Math.max(24, decoration);
  })).toBe(true);

  const terms = page.getByRole("checkbox", { name: /Ik ga akkoord met de algemene voorwaarden/ });
  const submit = page.getByRole("button", { name: "Aanvraag versturen", exact: true });
  await expect(terms).not.toBeChecked();
  await expect(submit).toBeDisabled();
  await terms.check();
  await expect(submit).toBeEnabled();
  await terms.uncheck();
  await expect(submit).toBeDisabled();
  await terms.check();
  await page.getByRole("button", { name: "Vorige", exact: true }).click();
  await page.getByRole("button", { name: "Volgende", exact: true }).click();
  await expect(terms).not.toBeChecked();
  await expect(submit).toBeDisabled();
  await terms.check();
  await expect(submit).toBeEnabled();
  await expectNoHorizontalOverflow(page);
  expect(submissions).toBe(0);
});

test("bij traag laden kan de eerste kentekeninvoer niet verloren gaan", async ({ page }) => {
  let releaseScripts!: () => void;
  const scriptsMayLoad = new Promise<void>(resolve => { releaseScripts = resolve; });
  await page.route("**/_next/static/**/*.js", async route => { await scriptsMayLoad; await route.continue(); });
  await page.route("**/api/analytics/form-start", route => route.fulfill({ status: 204 }));
  await page.route("**/api/rdw", route => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ found: false }) }));
  try {
    await page.goto("/auto-aanmelden", { waitUntil: "commit" });
    const plate = page.locator("#registration");
    await expect(plate).toBeDisabled();
    releaseScripts();
    await expect(plate).toBeEnabled();
    await plate.fill("AA11BB");
    await expect(plate).toHaveValue("AA-11-BB");
    await page.getByRole("button", { name: "Gegevens ophalen" }).click();
    await expect(page.getByText("Stap 2 van 6", { exact: true })).toBeVisible();
  } finally {
    releaseScripts();
  }
});
});
}
