import assert from "node:assert/strict";
import { stat } from "node:fs/promises";
import { chromium } from "playwright";

const browser = await chromium.launch();
try {
  const page = await browser.newPage({
    reducedMotion: "reduce",
    viewport: { width: 1440, height: 960 },
  });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const origin = "https://leshy.test";
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    assert.equal(url.origin, origin);
    assert.ok(!url.pathname.startsWith("/demo/"));
    const file = url.pathname.endsWith("/") ? url.pathname + "index.html" : url.pathname;
    return route.fulfill({ path: "dist" + file });
  });
  await page.goto(origin + "/benchmarks/");
  assert.equal(await page.locator("tbody tr:visible").count(), 12);
  await page.selectOption("#point", "nym-small");
  assert.match(await page.locator("output").innerText(), /96\.8%/);
  await page.selectOption("#track", "alone");
  assert.equal(await page.locator("tbody tr:visible").count(), 11);
  await page.selectOption("#subset", "person");
  assert.match(await page.locator("#sample-count").innerText(), /420 occurrences/);
  await page.locator('button[value="mb"]').click();
  assert.equal(await page.locator("tbody tr:visible").first().getAttribute("data-id"), "pii-nano");
  await page.selectOption("#track", "pipeline");
  await page.selectOption("#subset", "headers");
  assert.equal(await page.locator('tr[data-id="gliner-x-small"] td').nth(5).innerText(), "30");
  await page.selectOption("#case", "de-2-exception");
  await page.selectOption("#backend", "nym");
  assert.equal(await page.locator("pre:visible .Exposed").innerText(), "Gutjahr-Breuer");
  await page.selectOption("#stage", "alone");
  assert.match(await page.locator("pre:visible").innerText(), /Gutjahr-Breuer/);
  assert.equal(await page.locator("pre:visible .Exposed").count(), 0);
  for (const link of await page.locator("a[download]").all()) {
    const file = await link.getAttribute("href");
    assert.ok(file && file.startsWith("/") && (await stat("dist" + file)).size > 0);
  }
  await page.getByRole("button", { name: "Dark theme" }).click();
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
  }
  await page.locator("header .name").click();
  await page.waitForURL(origin + "/#top");
  assert.match(await page.locator("#check").innerText(), /2,674/);
  assert.deepEqual(errors, []);
  console.log("Benchmark interactions, downloads and navigation passed");
} finally {
  await browser.close();
}
