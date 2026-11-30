import { expect, test } from "@playwright/test";
import { LEGAL_DOWNLOAD, LEGAL_TEXT } from "../lib/legal/documents";

test("voorwaarden en privacy zijn bereikbaar, leesbaar en als dezelfde versie te bewaren", async ({ page, request }) => {
  for (const width of [320,1280]) {
    await page.setViewportSize({width,height:900});
    await page.goto("/privacy-en-voorwaarden");
    await expect(page.getByRole("heading",{level:1})).toHaveText("Algemene voorwaarden en privacy.");
    await expect(page.getByRole("heading",{name:"Privacyverklaring",exact:true})).toHaveCount(1);
    await expect(page.getByRole("main")).toContainText("53076559");
    await expect(page.getByRole("link",{name:"Download en bewaar deze versie (.txt)"})).toHaveAttribute("href",LEGAL_DOWNLOAD);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.screenshot({path:`test-results/legal-${width}.png`,fullPage:true});
  }
  const download=await request.get(LEGAL_DOWNLOAD);
  expect(download.ok()).toBe(true);
  expect(await download.text()).toBe(LEGAL_TEXT);
});
