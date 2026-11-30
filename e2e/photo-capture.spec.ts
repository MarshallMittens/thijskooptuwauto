import { expect, test } from "@playwright/test";
import sharp from "sharp";

test.beforeEach(async ({ page }) => {
  // Start at the public photo step without submitting or storing an application.
  await page.addInitScript(() => {
    sessionStorage.setItem("thijskooptuauto.application.v1", JSON.stringify({ step: 4, condition: { transport: "in overleg" } }));
  });
  await page.goto("/auto-aanmelden?kenteken=ZZZZZZ");
  await expect(page.getByRole("heading", { name: "Laat je auto duidelijk zien" })).toBeVisible();
});

test("camera capture shows an oriented JPEG, preserves it on failure and replaces it", async ({ page }) => {
  const tile = page.locator('div[aria-label="Foto’s per autohoek"] > div').first();
  await tile.getByRole("button", { name: /^Schuin van voren/ }).click();
  const input = page.getByLabel("Maak foto: Schuin van voren (linksvoor)", { exact: true });
  await expect(input).toHaveAttribute("accept", "image/jpeg");
  await expect(input).toHaveAttribute("capture", "environment");
  const choosing = page.waitForEvent("filechooser");
  await input.click();
  const chooser = await choosing;
  const original = await sharp({ create: { width: 1200, height: 800, channels: 3, background: "#cc9966" } }).withMetadata({ orientation: 6 }).jpeg().toBuffer();
  await chooser.setFiles({ name: "IMG_1234.jpg", mimeType: "image/jpeg", buffer: original });
  const preview = tile.getByRole("img", { name: "Geselecteerde autofoto" });
  await expect(preview).toBeVisible();
  await expect.poll(() => preview.evaluate((image: HTMLImageElement) => ({ width: image.naturalWidth, height: image.naturalHeight }))).toEqual({ width: 800, height: 1200 });
  const originalUrl = await preview.getAttribute("src");
  const encoded = await preview.evaluate(async (image: HTMLImageElement) => { const file = await (await fetch(image.src)).blob(); return { type: file.type, size: file.size }; });
  expect(encoded.type).toBe("image/jpeg");
  expect(encoded.size).toBeGreaterThan(0);
  await expect(input).toHaveValue("");
  await expect(page.getByText("Geselecteerd: 1 van 12.", { exact: false })).toBeVisible();

  await tile.getByRole("button", { name: "Vervangen", exact: true }).click();
  await input.setInputFiles({ name: "invalid.heic", mimeType: "image/heic", buffer: Buffer.from("invalid HEIC bytes") });
  await expect(page.locator("form").getByRole("alert")).toContainText("kon niet worden verwerkt");
  await expect(preview).toHaveAttribute("src", originalUrl!);
  await expect(page.getByText("Geselecteerd: 1 van 12.", { exact: false })).toBeVisible();

  const replacement = await sharp({ create: { width: 320, height: 200, channels: 3, background: "#66aacc" } }).jpeg().toBuffer();
  await input.setInputFiles({ name: "IMG_5678.JPG", mimeType: "", buffer: replacement });
  await expect(page.locator("form").getByRole("alert")).toHaveCount(0);
  await expect.poll(() => preview.getAttribute("src")).not.toBe(originalUrl);
  await expect(preview).toHaveCount(1);
  await expect(page.getByText("Geselecteerd: 1 van 12.", { exact: false })).toBeVisible();
  await tile.getByRole("button", { name: "Verwijderen", exact: true }).click();
  await expect(preview).toHaveCount(0);
  await expect(page.getByText("Geselecteerd: 0 van 12.", { exact: false })).toBeVisible();
});

test("a large extra camera photo is resized and visible in the photo list", async ({ page }) => {
  const jpeg = await sharp({ create: { width: 4000, height: 3000, channels: 3, background: "#72a699" } }).jpeg().toBuffer();
  const largeOriginal = Buffer.concat([jpeg, Buffer.alloc(11 * 1024 * 1024)]);
  const input = page.getByLabel("Maak een extra autofoto", { exact: true });
  await expect(input).toHaveAttribute("id", "camera-photo");
  await expect(input).toHaveAttribute("capture", "environment");
  await input.setInputFiles({ name: "camera-large.jpg", mimeType: "image/jpeg", buffer: largeOriginal });
  const preview = page.getByRole("img", { name: "Geselecteerde foto: camera-large.jpg", exact: true });
  await expect(preview).toBeVisible();
  const result = await preview.evaluate(async (image: HTMLImageElement) => { const file = await (await fetch(image.src)).blob(); return { type: file.type, size: file.size, width: image.naturalWidth, height: image.naturalHeight }; });
  expect(result.type).toBe("image/jpeg");
  expect(result.size).toBeLessThan(10 * 1024 * 1024);
  expect([result.width, result.height]).toEqual([2400, 1800]);
  await input.setInputFiles({ name: "camera-large.jpg", mimeType: "image/jpeg", buffer: jpeg });
  await expect(page.getByText("Geselecteerd: 2 van 12.", { exact: false })).toBeVisible();
  await expect(page.getByRole("img", { name: "Geselecteerde foto: camera-large.jpg", exact: true })).toHaveCount(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("the camera input stays intact until its file is read and processed", async ({ page }) => {
  await page.evaluate(() => {
    const original = File.prototype.arrayBuffer;
    File.prototype.arrayBuffer = function () {
      if (this.name !== "slow-camera.jpg") return original.call(this);
      return new Promise<ArrayBuffer>((resolve, reject) => {
        (window as unknown as { finishCameraRead: () => void }).finishCameraRead = () => { original.call(this).then(resolve, reject); };
      });
    };
  });
  const jpeg = await sharp({ create: { width: 200, height: 100, channels: 3, background: "#ccaa66" } }).jpeg().toBuffer();
  const input = page.getByLabel("Maak een extra autofoto", { exact: true });
  await input.setInputFiles({ name: "slow-camera.jpg", mimeType: "image/jpeg", buffer: jpeg });
  await expect(page.getByRole("status")).toContainText("Foto 1 van 1 verwerken");
  await expect(input).not.toHaveValue("");
  await expect(page.getByRole("button", { name: "Volgende", exact: true })).toBeDisabled();
  await page.evaluate(() => (window as unknown as { finishCameraRead: () => void }).finishCameraRead());
  await expect(page.getByRole("img", { name: "Geselecteerde foto: slow-camera.jpg", exact: true })).toBeVisible();
  await expect(input).toHaveValue("");
  await expect(page.getByRole("button", { name: "Volgende", exact: true })).toBeEnabled();
});
