import { expect, test } from "@playwright/test";

test("de openbare statuscontrole toont geen interne gegevens", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ status: "ok" });
  expect(response.headers()["cache-control"]).toContain("no-store");

  const deepResponse = await request.get("/api/health?deep=1");
  expect(deepResponse.status()).toBe(401);
  expect(await deepResponse.json()).toEqual({ status: "unauthorized" });
});

test("de kentekenactie opent de aanmeldwizard met genormaliseerd kenteken", async ({ page }) => {
  await page.route("**/api/analytics/form-start", (route) => route.fulfill({ status: 204 }));
  await page.route("**/api/rdw", (route) => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ found: false }),
  }));
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Wat bieden garages voor jouw auto?");
  await expect(page.getByText("Veilig en vrijblijvend aanmelden")).toBeVisible();
  await expect(page.getByRole("link", { name: "Google-beoordeling: 4,5 van 5 uit 28 reviews" })).toBeVisible();
  const benefits = page.getByRole("list").filter({ hasText: "Geen account nodig" });
  await expect(benefits).toContainText("Persoonlijk contact met Thijs");
  expect((await benefits.boundingBox())!.y).toBeLessThan((await page.locator("#license-plate").boundingBox())!.y);
  expect((await page.locator("#klantervaringen").boundingBox())!.y).toBeLessThan((await page.locator("#ervaring").boundingBox())!.y);
  const plateAndButton = await page.evaluate(() => {
    const plateElement = document.querySelector(".license-plate-text")?.parentElement;
    const buttonElement = document.querySelector(".license-plate-submit");
    const plate = plateElement?.getBoundingClientRect();
    const button = buttonElement?.getBoundingClientRect();
    return { plateHeight: plate?.height, buttonHeight: button?.height, plateRadius: plateElement ? getComputedStyle(plateElement).borderRadius : null, buttonRadius: buttonElement ? getComputedStyle(buttonElement).borderRadius : null };
  });
  expect(plateAndButton.buttonHeight).toBe(plateAndButton.plateHeight);
  expect(plateAndButton.buttonRadius).toBe(plateAndButton.plateRadius);

  const registration = page.getByRole("textbox", { name: "Vul je kenteken in" });
  await registration.fill("zz-zz-zz");
  await expect(registration).toHaveValue("ZZ-ZZ-ZZ");
  await page.getByRole("button", { name: "Gratis mijn auto aanmelden" }).click();

  await expect(page).toHaveURL(/\/auto-aanmelden\?kenteken=ZZZZZZ&ophalen=1$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Vertel ons over je auto");
  await expect(page.getByText("Stap 2 van 6")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Controleer de voertuiggegevens" })).toBeVisible();
  await expect(page.getByRole("status")).toContainText("Vul de gegevens handmatig in");
});

test("een onvolledig kenteken geeft een fout en verzendt niet", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("textbox", { name: "Vul je kenteken in" }).fill("ZZ");
  await page.getByRole("button", { name: "Gratis mijn auto aanmelden" }).click();

  await expect(page.locator("#plate-message")).toContainText("Vul een volledig Nederlands kenteken in");
  await expect(page).toHaveURL("/");
});

test("het hoofdmenu blijft staan terwijl de voordelenbalk uit beeld schuift", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto("/");

  const benefits = page.locator('aside[aria-label="Waarom Thijskooptuwauto"]');
  const navigation = page.locator("header").first();
  await expect(benefits).toBeVisible();
  await expect(navigation).toHaveCSS("position", "sticky");

  await page.evaluate(() => window.scrollTo(0, 1000));
  await expect.poll(async () => Math.round((await navigation.boundingBox())?.y ?? -1)).toBe(0);
  await expect.poll(async () => (await benefits.boundingBox())?.y ?? 0).toBeLessThan(0);
});

test("besloten dealer- en beheerroutes leiden gasten naar inloggen", async ({ page }) => {
  await page.goto("/dealer");
  await expect(page).toHaveURL(/\/inloggen\?returnTo=%2Fdealer$/);
  await expect(page.getByRole("heading", { name: "Inloggen" })).toBeVisible();

  await page.goto("/beheer");
  await expect(page).toHaveURL(/\/inloggen\?returnTo=%2Fbeheer$/);
  await expect(page.getByRole("heading", { name: "Inloggen" })).toBeVisible();
});

test("publieke procespagina en mobiel kentekenveld blijven bruikbaar", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.getByRole("textbox", { name: "Vul je kenteken in" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Gratis mijn auto aanmelden" })).toBeVisible();
  await page.getByLabel("Hoofdmenu", { exact: true }).click();
  await expect(page.getByRole("link", { name: "Voor bedrijven: inloggen" })).toHaveAttribute("href", "/inloggen?returnTo=%2Fdealer");
  await page.keyboard.press("Escape");
  for (let i = 0; i < 3; i++) await page.getByTestId("trust-ticker-viewport").press("ArrowRight");
  await expect(page.getByRole("link", { name: "Google-beoordeling: 4,5 van 5 uit 28 reviews" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Google-beoordeling: 4,5 van 5 uit 28 reviews" })).toContainText("4,5 / 5");
  await expect(page.getByRole("heading", { name: "Wil je meebieden op geselecteerd aanbod?" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Bedrijfsaccount aanvragen" })).toHaveAttribute("href", "/registreren");
  await expect(page.getByRole("link", { name: "Al een account? Inloggen" })).toHaveAttribute("href", "/inloggen?returnTo=%2Fdealer");
  await page.locator("summary[aria-label='Taal: Nederlands']").click();
  await expect(page.getByText("Nederlands", { exact: true })).toBeVisible();
  await expect(page.getByRole("img", { name: "Vlag van Frankrijk" })).toBeVisible();
  await expect(page.getByRole("img", { name: "Vlag van Duitsland" })).toBeVisible();
  await expect(page.getByRole("img", { name: "Vlag van het Verenigd Koninkrijk" })).toBeVisible();
  await expect(page.getByText("Nederland", { exact: true })).toBeVisible();
  await expect(page.getByText("Frankrijk", { exact: true })).toBeVisible();
  await expect(page.getByText("Duitsland", { exact: true })).toBeVisible();
  await expect(page.getByText("Verenigd Koninkrijk", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /Français/ })).toBeDisabled();
  await expect(page.getByRole("button", { name: /Deutsch/ })).toBeDisabled();
  await expect(page.getByRole("button", { name: /English/ })).toBeDisabled();
  await expect(page.locator("#klantervaringen").getByText("4,5", { exact: true })).toBeVisible();
  await expect(page.locator("#klantervaringen").getByRole("link", { name: "Bekijk alle reviews" })).toHaveAttribute("href", /google\.com\/maps/);
  await expect(page.locator("#klantervaringen").getByRole("img", { name: "4 van 5 sterren" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Volg Thijskooptuwauto op Facebook" })).toHaveAttribute("href", "https://www.facebook.com/thijskooptuwauto.nl");
  await expect(page.getByRole("link", { name: "Volg Thijskooptuwauto op Instagram" })).toHaveAttribute("href", "https://www.instagram.com/thijskooptuwauto/");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await page.goto("/hoe-werkt-het");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Zo werkt jouw auto aanmelden bij Thijskooptuwauto.");
  await expect(page.getByRole("main").getByRole("link", { name: "Start uw taxatie", exact: true })).toHaveAttribute("href", "/auto-aanmelden");
  await expect(page.getByRole("contentinfo").getByRole("link", { name: "Start uw taxatie", exact: true })).toHaveAttribute("href", "/auto-aanmelden");
  await expect(page.getByRole("contentinfo")).toContainText("Uw aanvraag garandeert geen bod of verkoop.");

  await page.goto("/over-ons#klantervaringen");
  await expect(page.getByRole("main").getByRole("link", { name: "Start uw taxatie", exact: true })).toHaveAttribute("href", "/auto-aanmelden");
  await expect(page.getByRole("contentinfo").getByRole("link", { name: "Start uw taxatie", exact: true })).toHaveAttribute("href", "/auto-aanmelden");
  await expect(page.getByRole("contentinfo")).toContainText("Uw aanvraag garandeert geen bod of verkoop.");
  await expect(page.getByRole("heading", { name: "Klanten over hun ervaring met Thijs." })).toBeVisible();
  await expect(page.locator("#klantervaringen").getByText("“Zeer vriendelijke man! Doet eerlijk zaken.”")).toBeVisible();
});

test("RDW-uitval laat handmatige invoer toe zonder contactgegevens op te slaan", async ({ page }) => {
  await page.route("**/api/analytics/form-start", (route) => route.fulfill({ status: 204 }));
  await page.route("**/api/rdw", (route) => route.fulfill({
    status: 503,
    contentType: "application/json",
    body: JSON.stringify({ unavailable: true }),
  }));

  await page.goto("/auto-aanmelden?kenteken=ZZZZZZ");
  await expect(page.getByRole("heading", { name: "Wat is het kenteken?" })).toBeVisible();
  await expect(page.getByText("Goed begonnen!", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Nog slechts 5 stappen voor een volledige aanvraag.", { exact: false })).toHaveCount(0);
  await page.getByRole("button", { name: "Gegevens ophalen" }).click();
  await expect(page.getByText("Goed bezig!", { exact: true })).toBeVisible();
  await expect(page.getByText("Nog slechts 4 stappen voor een volledige aanvraag.", { exact: false })).toBeVisible();
  await expect(page.getByRole("status")).toContainText("Vul de gegevens handmatig in");
  await page.locator("#make").fill("TESTMERK");
  await page.locator("#model").fill("TESTMODEL");
  await page.getByRole("button", { name: "Volgende" }).click();

  await expect(page.getByRole("heading", { name: "Technische staat van je auto" })).toBeVisible();
  await page.locator("#mileage").fill("42000");
  await page.getByRole("button", { name: "1 sleutel" }).click();
  await expect(page.getByRole("button", { name: "1 sleutel" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("group", { name: "Staat buitenkant" }).getByRole("button", { name: "Zo goed als nieuw" }).click();
  await page.getByRole("group", { name: "Staat interieur" }).getByRole("button", { name: "Normale gebruikssporen" }).click();
  await page.getByLabel("Toelichting buitenkant (optioneel)").fill("Fictieve kras op rechterdeur");
  await page.getByLabel("Toelichting interieur (optioneel)").fill("Fictieve slijtage aan stoel");
  await expect(page.getByRole("button", { name: "Zelf brengen", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Geen gebreken" })).toBeHidden();
  await page.getByText("Extra technische gegevens (optioneel)", { exact: true }).click();
  await page.getByRole("button", { name: "Geen gebreken" }).click();
  await page.getByRole("button", { name: "Vakgarage" }).click();
  await page.getByRole("button", { name: "Zelf brengen", exact: true }).click();
  await page.getByRole("button", { name: "Volgende" }).click();

  await page.locator("#photos").setInputFiles({
    name: "fictieve-testfoto.png",
    mimeType: "image/png",
    buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aAocAAAAASUVORK5CYII=", "base64"),
  });
  await page.getByRole("button", { name: "Volgende" }).click();
  await page.locator("#fullName").fill("Fictieve Verkoper");
  await page.locator("#email").fill("proefpersoon@example.test");
  await page.locator("#phone").fill("0612345678");
  await page.locator("#postalCode").fill("1234AB");
  await page.getByRole("button", { name: "Volgende" }).click();

  await expect(page.getByRole("heading", { name: "Klaar om je aanvraag te versturen?" })).toBeVisible();
  await expect(page.getByText("Buitenkant: Zo goed als nieuw · Interieur: Normale gebruikssporen")).toBeVisible();
  await expect(page.getByText("Buitenkant: Fictieve kras op rechterdeur")).toBeVisible();
  await expect(page.getByText("Interieur: Fictieve slijtage aan stoel")).toBeVisible();
  await expect(page.getByText("1 foto(’s) geselecteerd")).toBeVisible();
  const savedDraft = await page.evaluate(() => sessionStorage.getItem("thijskooptuauto.application.v1"));
  expect(savedDraft).not.toContain("proefpersoon@example.test");
  expect(savedDraft).not.toContain("0612345678");
  await expect(page.getByRole("checkbox", { name: /Ik ga akkoord met de algemene voorwaarden/ })).not.toBeChecked();
  await expect(page.getByRole("button", { name: "Aanvraag versturen", exact: true })).toBeDisabled();
  await page.getByRole("checkbox", { name: /Ik ga akkoord met de algemene voorwaarden/ }).check();
  await expect(page.getByRole("button", { name: "Aanvraag versturen", exact: true })).toBeEnabled();
  await expect(page.getByRole("link", { name: "Download en bewaar de voorwaarden en privacyverklaring" })).toHaveAttribute("download", "");
  await page.getByRole("checkbox", { name: /Ik ga akkoord met de algemene voorwaarden/ }).uncheck();
  await expect(page.getByRole("button", { name: "Aanvraag versturen", exact: true })).toBeDisabled();
  // Bewust geen klik op 'Aanvraag versturen': deze proef schrijft geen aanvraag weg.
});

test("het aangeleverde portret is zichtbaar op de bedankpagina en Over ons", async ({ page }) => {
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    for (const url of ["/auto-aanmelden/bedankt", "/over-ons"]) {
      // Geen referentie en geen POST: de proef maakt geen echte aanvraag aan.
      await page.goto(url);
      const portrait = page.getByRole("img", { name: "Portret met duim omhoog" });
      await portrait.scrollIntoViewIfNeeded();
      await expect(portrait).toBeVisible();
      await expect.poll(() => portrait.evaluate(img => (img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      if (url.includes("bedankt")) {
        await expect(page.getByRole("heading", { name: /Thijs .*persoonlijk bedanken/ })).toBeVisible();
      }
    }
  }
});

test("verkoopteller toont hele cijfers en een gedateerde stand op mobiel", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-01T12:00:00Z"));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/public/sales-count", route => route.fulfill({ json: { total: 4298, asOf: "2026-12-08T23:00:00.000Z" } }));
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Al 15 jaar een betrouwbaar adres voor uw auto." })).toBeVisible();
  await expect(page.getByTestId("sales-odometer")).toHaveAttribute("aria-label", "4.298 verkochte auto’s");
  expect(await page.getByTestId("sales-odometer-digit").evaluateAll(digits => digits.map(digit => digit.getAttribute("data-digit")))).toEqual(["0", "0", "4", "2", "9", "8"]);
  await expect(page.getByTestId("sales-odometer-digit").last()).toHaveAttribute("data-wheel", "white");
  await expect(page.getByTestId("sales-odometer")).toHaveAttribute("title", "Stand per 9 december 2026");
  await expect(page.getByRole("heading", { name: "Auto’s verkocht", exact: true })).toBeVisible();
  await expect(page.getByText("Ben jij de volgende?", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("verkoopteller behoudt een gedateerde startstand als het aggregaat niet bereikbaar is", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-01T12:00:00Z"));
  await page.route("**/api/public/sales-count", route => route.fulfill({ status: 503, json: { error: "sales_count_unavailable" } }));
  await page.goto("/");
  await expect(page.getByTestId("sales-odometer")).toHaveAttribute("aria-label", "4.292 verkochte auto’s");
  await expect(page.getByTestId("sales-odometer")).toHaveAttribute("title", "Stand per 1 december 2026");
});

test("taalkeuze past op smalle schermen zonder de USP's te overlappen", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [320, 390, 768, 1024, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/");
    const ticker = page.getByTestId("trust-ticker-viewport");
    const language = page.getByLabel("Taal: Nederlands", { exact: true });
    const tickerBox = (await ticker.boundingBox())!;
    const languageBox = (await language.boundingBox())!;
    expect(tickerBox.x + tickerBox.width).toBeLessThanOrEqual(languageBox.x);
    if (width < 1280) await expect(page.getByTestId("header-language-slot")).toHaveCSS("border-left-width", "0px");
    await expect(page.getByRole("button", { name: "Volgend voordeel" })).toHaveCount(0);
    expect(languageBox.x + languageBox.width).toBeLessThanOrEqual(width);
    await language.click();
    const menu = page.getByLabel("Kies een taal", { exact: true });
    await expect(menu).toBeVisible();
    const menuBox = (await menu.boundingBox())!;
    expect(menuBox.x).toBeGreaterThanOrEqual(0);
    expect(menuBox.x + menuBox.width).toBeLessThanOrEqual(width);
    await expect(page.getByRole("button", { name: /English/ })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await language.click();
    await ticker.click({ position: { x: 5, y: 5 } });
    await expect(menu).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await expect(page.getByRole("button", { name: "USP-beweging pauzeren" })).toBeHidden();
  }
});

test("mobiele voordelen wisselen zonder pijl, play- of pauzeknop en zijn handmatig bereikbaar", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/");
  const ticker = page.getByTestId("trust-ticker-viewport");
  const slides = ticker.getByTestId("trust-slide");
  await expect(slides.filter({ visible: true })).toHaveCount(1);
  await expect(ticker).toHaveAttribute("data-active-slide", "1", { timeout: 6000 });
  await expect(page.getByRole("button", { name: /USP-beweging (pauzeren|hervatten)/ })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Volgend voordeel" })).toHaveCount(0);
  await ticker.press("ArrowRight");
  const stopped = await ticker.getAttribute("data-active-slide");
  await page.waitForTimeout(4200);
  await expect(ticker).toHaveAttribute("data-active-slide", stopped!);
  for (let i = Number(stopped); i < 3; i++) await ticker.press("ArrowRight");
  await expect(ticker.getByRole("link", { name: /Google-beoordeling/ })).toBeVisible();
  await expect(slides.filter({ visible: true })).toHaveCount(1);
  await ticker.press("ArrowRight");
  await expect(ticker).toHaveAttribute("data-active-slide", "0");
  await ticker.press("ArrowLeft");
  await expect(ticker).toHaveAttribute("data-active-slide", "3");
  await ticker.evaluate(el => {
    const start = new Touch({ identifier: 1, target: el, clientX: 180, clientY: 20 });
    const end = new Touch({ identifier: 1, target: el, clientX: 80, clientY: 20 });
    el.dispatchEvent(new TouchEvent("touchstart", { bubbles: true, touches: [start] }));
    el.dispatchEvent(new TouchEvent("touchend", { bubbles: true, changedTouches: [end] }));
  });
  await expect(ticker).toHaveAttribute("data-active-slide", "0");
  await expect(page.getByRole("button", { name: /USP-beweging (pauzeren|hervatten)/ })).toHaveCount(0);
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(slides.filter({ visible: true })).toHaveCount(4);
  await expect(page.getByRole("button", { name: "USP-beweging pauzeren" })).toBeHidden();
});

test("mechanische teller komt na de rolbeweging uit op het hele eindcijfer", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-01T12:00:00Z"));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.route("**/api/public/sales-count", route => route.fulfill({ json: { total: 4292, asOf: "2026-12-01T10:28:00.000Z" } }));
  await page.goto("/");
  const unit = page.getByTestId("sales-odometer-digit").last();
  await expect(unit).toHaveAttribute("data-digit", "2");
  await expect(unit).toHaveAttribute("data-wheel", "white");
  const drum = unit.getByTestId("sales-wheel-drum");
  await expect.poll(() => drum.evaluate(el => {
    const bounds = el.getBoundingClientRect();
    const last = el.lastElementChild!.getBoundingClientRect();
    const window = el.parentElement!.getBoundingClientRect();
    return Math.abs(last.top - window.top - 1) < 2 && bounds.height > 0;
  })).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("mobiele kilometerteller gebruikt grotere cijfers zonder de wielen te vergroten", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/public/sales-count", route => route.fulfill({ json: { total: 4292, asOf: "2026-12-01T10:28:00.000Z" } }));
  for (const width of [320, 390, 600]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/");
    const wheels = page.getByTestId("sales-odometer-digit");
    await expect(wheels).toHaveCount(6);
    await expect(wheels.last()).toHaveAttribute("data-wheel", "white");
    const dimensions = await wheels.first().evaluate(el => {
      const face = el.querySelector(".sales-wheel-face")!;
      return { font: parseFloat(getComputedStyle(face).fontSize), height: el.getBoundingClientRect().height };
    });
    expect(dimensions.font).toBeGreaterThanOrEqual(22);
    expect(dimensions.font).toBeLessThan(dimensions.height);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
});


test("particuliere verkopers hebben geen accountportaal of verificatielink nodig", async ({ page, request }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Mijn aanvraag", exact: true })).toHaveCount(0);
  await page.goto("/mijn-aanvraag");
  await expect(page).toHaveURL(/\/contact$/);
  const retired = await request.post("/api/seller/access", { data: {} });
  expect(retired.status()).toBe(410);
});
