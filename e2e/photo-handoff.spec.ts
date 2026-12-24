import { expect, test, type Page } from "@playwright/test";
import { IDEMPOTENCY_KEY, STORAGE_KEY } from "../lib/applications/session";

test("QR opent op een ander apparaat bij de foto's met hetzelfde concept", async ({ page, browser, baseURL }) => {
  const token = "z".repeat(43);
  const mobile = await browser.newPage({ baseURL, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  let draft: { payload: object; attempt: string } | undefined;
  let received = false;
  const stub = async (target: Page) => {
    await target.route("**/api/applications/handoff", async (route) => {
      const body = route.request().postDataJSON();
      if (body.action === "issue") {
        draft = { payload: body.payload, attempt: body.attempt };
        return route.fulfill({ json: { state: "ready", token, expiresAt: new Date(Date.now() + 900000).toISOString() } });
      }
      if (body.action === "claim" && body.token === token && draft && !received) {
        received = true;
        return route.fulfill({ json: { state: "received", ...draft } });
      }
      return route.fulfill({ json: { state: body.action === "status" && received ? "claimed" : "invalid" } });
    });
  };
  try {
    await stub(page);
    await stub(mobile);
    await page.route("**/api/analytics/form-start", (route) => route.fulfill({ status: 204 }));
    await page.route("**/api/rdw", (route) => route.fulfill({ json: { found: true, vehicle: {
      make: "DEMO", model: "Voorbeeld", year: 2017, sourceData: { vehicle: {} }, fetchedAt: "2026-01-01",
    } } }));
    await page.goto("/auto-aanmelden?kenteken=ZZZZZZ&ophalen=1");
    await expect(page.locator("#make")).toHaveValue("DEMO");
    await page.getByLabel("Airco", { exact: true }).check();
    await page.getByLabel("Overige optie 1").fill("Testoptie");
    await page.getByRole("button", { name: "Volgende", exact: true }).click();
    await page.locator("#mileage").fill("62000");
    await page.getByRole("group", { name: "Staat buitenkant" }).getByRole("button", { name: "Normale gebruikssporen" }).click();
    await page.getByRole("group", { name: "Staat interieur" }).getByRole("button", { name: "Zo goed als nieuw" }).click();
    await page.getByRole("button", { name: "In overleg", exact: true }).click();
    await page.getByText("Extra technische gegevens (optioneel)", { exact: true }).click();
    await page.locator("#tire-depth").fill("3.5");
    await page.getByRole("button", { name: "Volgende", exact: true }).click();
    await expect(page.locator("#handoff-title")).toBeVisible();
    await expect(page.locator("aside[aria-labelledby=handoff-title] svg title")).toHaveCount(1);
    expect(draft?.payload).toMatchObject({
      vehicle: { registration: "ZZZZZZ", make: "DEMO", year: "2017" },
      condition: { mileageKm: "62000", tireDepth: "3.5", options: ["Airco"], customOptions: ["Testoptie"] },
    });
    expect(draft?.payload).not.toHaveProperty("vehicle.sourceData");
    await mobile.goto("/auto-aanmelden/verder#" + token);
    await expect(mobile.getByText("Stap 4 van 6")).toBeVisible();
    await expect(mobile.getByRole("button", { name: "Foto’s maken", exact: true })).toBeVisible();
    await expect(mobile.getByRole("button", { name: "Foto’s kiezen", exact: true })).toBeVisible();
    await expect(mobile.locator("#camera-photo")).toHaveAttribute("capture", "environment");
    await expect(mobile.locator("#handoff-title")).toHaveCount(0);
    expect(await mobile.evaluate((key) => JSON.parse(sessionStorage.getItem(key)!), STORAGE_KEY)).toEqual({ step: 4, ...draft?.payload });
    expect(await mobile.evaluate((key) => sessionStorage.getItem(key), IDEMPOTENCY_KEY)).toBe(draft?.attempt);
    await expect(page.getByText("Je gegevens zijn overgenomen", { exact: true })).toBeVisible({ timeout: 10000 });
    await expect(page.locator("#photos")).toHaveCount(0);
    await mobile.goto("/auto-aanmelden/verder#" + token);
    await expect(mobile.getByRole("status")).toContainText("verlopen of al gebruikt");
  } finally {
    await mobile.close();
  }
});
