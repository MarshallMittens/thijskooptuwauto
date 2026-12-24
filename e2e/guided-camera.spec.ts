import { expect, test, type Page } from "@playwright/test";
import path from "node:path";

const angles = ["Schuin linksvoor", "Schuin rechtsachter", "Interieur", "Dashboard", "Kilometerstand"];
const sample = path.resolve("public/photo-angles/front-left.png");
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const shutter = (page: Page) => page.getByRole("button", { name: /^Maak foto van / });
const heading = (page: Page) => page.locator("#camera-angle");
const count = (page: Page, n: number) => expect(page.getByText(`Geselecteerd: ${n} van 5`, { exact: false })).toBeVisible();

declare global {
  interface Window {
    cameraTest: { calls: MediaStreamConstraints[]; tracks: MediaStreamTrack[]; release?: () => void };
  }
}

async function start(page: Page, mode: "normal" | "denied" | "missing" | "delayed" = "normal") {
  await page.addInitScript((mode) => {
    sessionStorage.setItem("thijskooptuauto.application.v1", JSON.stringify({ step: 4, condition: { transport: "in overleg" } }));
    const probe = window.cameraTest = { calls: [], tracks: [] } as Window["cameraTest"];
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", { value: mode === "missing" ? undefined : async (constraints: MediaStreamConstraints) => {
      probe.calls.push(constraints);
      if (mode === "denied") throw new DOMException("Test", "NotAllowedError");
      if (mode === "delayed") await new Promise<void>((resolve) => { probe.release = resolve; });
      const canvas = document.createElement("canvas");
      canvas.width = 480;
      canvas.height = 640;
      const ctx = canvas.getContext("2d")!;
      const stream = canvas.captureStream(12);
      const [track] = stream.getVideoTracks();
      probe.tracks.push(track);
      const tick = () => {
        if (track.readyState !== "live") return;
        ctx.fillStyle = "#008060";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        requestAnimationFrame(tick);
      };
      tick();
      return stream;
    } });
  }, mode);
  await page.goto("/auto-aanmelden?kenteken=ZZZZZZ");
  await expect(button(page, "Foto’s maken")).toBeVisible();
  await expect(button(page, "Foto’s kiezen")).toBeVisible();
  await expect(page.locator("#handoff-title")).toHaveCount(0);
  expect(await page.evaluate(() => window.cameraTest.calls)).toEqual([]);
}

async function five(page: Page) {
  await button(page, "Foto’s maken").click();
  for (const name of angles) {
    await expect(heading(page)).toHaveText(name);
    await expect(button(page, "Overslaan")).toHaveCount(0);
    await shutter(page).click();
  }
  await expect(heading(page)).toHaveText("Schade van dichtbij");
}

const tracks = (page: Page) => page.evaluate(() => window.cameraTest.tracks.map((track) => track.readyState));

test.describe("begeleide fotostap", () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test("vijf hoeken in één stream, optionele schade, alleen het camerabeeld in de JPEG", async ({ page }) => {
    await start(page);
    await five(page);
    expect(await page.evaluate(() => window.cameraTest.calls)).toEqual([
      { audio: false, video: expect.objectContaining({ facingMode: { ideal: "environment" } }) },
    ]);
    await expect(button(page, "Overslaan")).toBeInViewport({ ratio: 1 });
    await button(page, "Overslaan").click();
    await count(page, 5);
    expect(await tracks(page)).toEqual(["ended"]);
    const preview = page.locator('img[alt^="Geselecteerde foto: hoek-1-"]');
    await expect(preview).toBeInViewport({ ratio: 0.9 });
    await expect(preview).toBeVisible();
    const result = await preview.evaluate(async (img: HTMLImageElement) => {
      const file = await (await fetch(img.src)).blob();
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 1;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0, 1, 1);
      return { type: file.type, dims: [img.naturalWidth, img.naturalHeight], rgba: [...ctx.getImageData(0, 0, 1, 1).data] };
    });
    expect(result.type).toBe("image/jpeg");
    expect(result.dims).toEqual([480, 640]);
    result.rgba.forEach((value, i) => expect(Math.abs(value - [0, 128, 96, 255][i])).toBeLessThan(4));
    await button(page, "Volgende").click();
    await expect(page.locator("#fullName")).toBeVisible();
  });

  test("tablet, draaien, opnieuw maken en twee schadefoto’s zonder dubbele opnames", async ({ page }) => {
    await page.setViewportSize({ width: 1194, height: 834 });
    await start(page);
    await five(page);
    await page.setViewportSize({ width: 844, height: 390 });
    await button(page, "Vorige foto opnieuw maken").click();
    await expect(heading(page)).toHaveText("Kilometerstand");
    await shutter(page).click();
    await expect(heading(page)).toHaveText("Schade van dichtbij");
    await shutter(page).click();
    await button(page, "Nog een foto").click();
    await shutter(page).click();
    await expect(button(page, "Nog een foto")).toBeVisible();
    await button(page, "Klaar").click();
    await count(page, 5);
    await expect(page.getByRole("button", { name: /^Bekijk foto / })).toHaveCount(7);
    await expect(page.locator('img[alt^="Geselecteerde foto: hoek-6-"]')).toHaveCount(2);
    expect(await tracks(page)).toEqual(["ended"]);
  });

  test("sluiten, hervatten, uit de galerij vervangen en een ontbrekende hoek herstellen", async ({ page }) => {
    await start(page);
    await button(page, "Foto’s maken").click();
    await shutter(page).click();
    await expect(heading(page)).toHaveText(angles[1]);
    await button(page, "Camera sluiten").click();
    await count(page, 1);
    await button(page, "Foto’s maken").click();
    await expect(heading(page)).toHaveText(angles[1]);
    await shutter(page).click();
    await expect(heading(page)).toHaveText(angles[2]);
    await page.evaluate(() => window.cameraTest.tracks.at(-1)!.dispatchEvent(new Event("ended")));
    await count(page, 2);
    await expect(page.getByText(/camera is gepauzeerd/)).toBeVisible();
    expect(await tracks(page)).toEqual(["ended", "ended"]);
    const first = button(page, "Bekijk foto 1, Schuin linksvoor");
    await first.click();
    await page.getByLabel("Vervangen uit galerij").setInputFiles(sample);
    await expect(page.locator('img[alt="Geselecteerde foto: hoek-1-front-left.jpg"]')).toBeVisible();
    await first.click();
    await button(page, "Opnieuw maken").click();
    await expect(heading(page)).toHaveText(angles[0]);
    await shutter(page).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await count(page, 2);
    await first.click();
    await button(page, "Verwijderen").click();
    await count(page, 1);
    await button(page, "Foto’s maken").click();
    await expect(heading(page)).toHaveText(angles[0]);
    await shutter(page).click();
    await expect(heading(page)).toHaveText(angles[2]);
    await page.keyboard.press("Escape");
    await count(page, 2);
    expect(await tracks(page)).toEqual(["ended", "ended", "ended", "ended"]);
  });

  test("geweigerde camera laat losse opname en galerij beschikbaar", async ({ page }) => {
    await start(page, "denied");
    await button(page, "Foto’s maken").click();
    await expect(page.getByText(/Geen toegang tot de camera/)).toBeVisible();
    await expect(page.locator("#camera-photo")).toHaveAttribute("capture", "environment");
    await page.locator("#camera-photo").setInputFiles(sample);
    await count(page, 1);
    const chooser = page.waitForEvent("filechooser");
    await button(page, "Foto’s kiezen").click();
    await (await chooser).setFiles([sample, sample]);
    await count(page, 3);
    expect(await tracks(page)).toEqual([]);
  });

  test("zonder camerafunctie volstaat één galerijfoto", async ({ page }) => {
    await start(page, "missing");
    await button(page, "Foto’s maken").click();
    await expect(page.getByText(/camera is niet beschikbaar/)).toBeVisible();
    await page.locator("#photos").setInputFiles(sample);
    await count(page, 1);
    await button(page, "Volgende").click();
    await expect(page.locator("#fullName")).toBeVisible();
  });

  test("lange hoeknamen blijven leesbaar zonder pictogram over het voorbeeld", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await start(page);
    await button(page, "Foto’s maken").click();
    await shutter(page).click();
    await expect(heading(page)).toHaveText("Schuin rechtsachter");
    const dialog = page.getByRole("dialog");
    await expect(page.locator("#camera-hint")).toHaveText("Hele auto en leesbaar kenteken");
    await expect(dialog.locator('[data-angle="rear-right"] img')).toBeVisible();
    await expect(dialog.locator("svg.lucide-plus")).toHaveCount(0);
    for (const [width, height, lines] of [[320, 568, 1], [568, 320, 2]]) {
      await page.setViewportSize({ width, height });
      await expect(dialog.getByText("Opnieuw", { exact: true })).toBeInViewport({ ratio: 1 });
      await expect(page.locator("#camera-hint")).toBeInViewport({ ratio: 1 });
      const layout = await heading(page).evaluate((title) => {
        const rect = title.getBoundingClientRect();
        const close = title.closest("dialog")!.querySelector("button")!.getBoundingClientRect();
        return {
          lines: Math.round(rect.height / parseFloat(getComputedStyle(title).lineHeight)),
          belowControls: rect.top > close.bottom,
          fits: title.scrollWidth <= title.clientWidth,
        };
      });
      expect(layout).toEqual({ lines, belowControls: true, fits: true });
    }
  });

  test("een verborgen pagina sluit de camera en behoudt de eerste foto", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await start(page);
    await button(page, "Foto’s maken").click();
    await shutter(page).click();
    await expect(heading(page)).toHaveText(angles[1]);
    expect(await page.getByRole("dialog").evaluate((el) => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight)).toBe(true);
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { configurable: true, value: true });
      document.dispatchEvent(new Event("visibilitychange"));
      Reflect.deleteProperty(document, "hidden");
    });
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(await tracks(page)).toEqual(["ended"]);
    await count(page, 1);
  });

  test("late toestemming na sluiten beëindigt de stream meteen", async ({ page }) => {
    await start(page, "delayed");
    await button(page, "Foto’s maken").click();
    await page.waitForFunction(() => !!window.cameraTest.release);
    await button(page, "Camera sluiten").click();
    await page.evaluate(() => window.cameraTest.release!());
    await expect.poll(() => tracks(page)).toEqual(["ended"]);
    await count(page, 0);
  });

  test("de twaalfde foto sluit de sessie en vervangen kan nog", async ({ page }) => {
    await start(page);
    const tip = page.getByText("Hoe meer duidelijke foto’s je toevoegt, hoe groter de kans op een goed bod.", { exact: true });
    await expect(tip).toBeVisible();
    await page.locator("#photos").setInputFiles(Array.from({ length: 11 }, () => sample));
    await count(page, 5);
    await expect(page.getByRole("button", { name: /^Bekijk foto / })).toHaveCount(11);
    await button(page, "Foto’s maken").click();
    await shutter(page).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await count(page, 5);
    await expect(page.getByRole("button", { name: /^Bekijk foto / })).toHaveCount(12);
    await expect(button(page, "Foto’s maken")).toHaveCount(0);
    await expect(tip).toHaveCount(0);
    await button(page, "Bekijk foto 1, Foto 1").click();
    await button(page, "Opnieuw maken").click();
    await shutter(page).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await count(page, 5);
    await expect(page.getByRole("button", { name: /^Bekijk foto / })).toHaveCount(12);
    expect(await tracks(page)).toEqual(["ended", "ended"]);
  });
});

test("alleen het aanmelddocument staat camera toe en desktop houdt de bestaande fotokeuze", async ({ page }) => {
  const allowsCamera = () => page.evaluate(() => (document as Document & { featurePolicy: { allowsFeature(name: string): boolean } }).featurePolicy.allowsFeature("camera"));
  await page.addInitScript(() => sessionStorage.setItem("thijskooptuauto.application.v1", JSON.stringify({ step: 4, condition: { transport: "in overleg" } })));
  const home = await page.goto("/");
  expect(home?.headers()["permissions-policy"]).toContain("camera=()");
  expect(await allowsCamera()).toBe(false);
  await page.route("**/api/applications/handoff", (route) => route.fulfill({ status: 503, json: {} }));
  const response = page.waitForResponse((response) => response.request().isNavigationRequest() && response.url().endsWith("/auto-aanmelden"));
  await page.getByRole("link", { name: "Meld je auto aan", exact: true }).first().click();
  expect((await response).headers()["permissions-policy"]).toBe("camera=(self), microphone=(), geolocation=()");
  await expect(page.getByText("Hoe meer duidelijke foto’s je toevoegt, hoe groter de kans op een goed bod.", { exact: true })).toBeVisible();
  const tiles = page.getByLabel("Foto’s per autohoek");
  await expect(tiles.getByText("Foto toevoegen", { exact: true })).toHaveCount(6);
  await expect(tiles.locator("img")).toHaveCount(6);
  const pictures = await tiles.locator("[data-angle] img").evaluateAll((images) => images.map((image) => {
    const frame = image.parentElement!.getBoundingClientRect();
    const sheet = image.getBoundingClientRect();
    return [image.parentElement!.dataset.angle, Math.round((frame.left - sheet.left) / frame.width), Math.round((frame.top - sheet.top) / frame.height)];
  }));
  expect(pictures).toEqual([
    ["front-left", 0, 0], ["rear-right", 1, 0], ["interior", 2, 0],
    ["dashboard", 0, 1], ["instruments", 1, 1], ["damage-close-up", 2, 1],
  ]);
  await expect(tiles.locator("svg.lucide-plus")).toHaveCount(0);
  await expect(button(page, "Foto’s maken")).toHaveCount(0);
  expect(await allowsCamera()).toBe(true);
  await page.getByRole("link", { name: "Thijs koopt uw auto — startpagina" }).first().click();
  await expect(page).toHaveURL("/");
  expect(await allowsCamera()).toBe(false);
});
