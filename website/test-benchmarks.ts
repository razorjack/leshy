import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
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
  page.setDefaultTimeout(5000);
  const checkDownloads = async (version: string, count: number) => {
    const files = await page.locator("a[download]").all();
    assert.equal(files.length, count);
    for (const link of files) {
      const file = await link.getAttribute("href");
      const name = await link.getAttribute("download");
      assert.ok(file?.startsWith("/_astro/") && name);
      assert.deepEqual(
        await readFile("dist" + file),
        await readFile("../docs/evaluation/" + version + "/" + name),
      );
    }
  };
  const checkWidths = async () => {
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    }
  };
  await page.goto(origin + "/benchmarks/");
  await checkDownloads("v2", 10);
  assert.match(await page.locator("h1").innerText(), /11 local PII models compared/);
  assert.ok(
    await page.locator("header").getByRole("link", { name: "Model benchmarks" }).isVisible(),
  );
  assert.deepEqual(
    await page
      .locator("#models, #model-map, #examples")
      .evaluateAll((elements) => elements.map((el) => el.id)),
    ["models", "model-map", "examples"],
  );
  const counts = async (i: number) =>
    page.locator("#examples .result").nth(i).locator('[role="cell"]').allTextContents();
  assert.deepEqual(await counts(0), ["137", "1", "1"]);
  assert.deepEqual(await counts(2), ["40", "14", "85"]);
  assert.equal(await page.locator("#examples mark").innerText(), "Duskfell Optics LLC");
  assert.match(await page.locator("#examples dd code").nth(1).innerText(), /• LLC$/);
  await page.selectOption("#worker", "nym");
  assert.deepEqual(await counts(2), ["95", "23", "21"]);
  await page.selectOption("#sample", "person");
  assert.deepEqual(await counts(2), ["36", "15", "14"]);
  assert.equal(await page.locator("#mention option").count(), 65);
  await page.selectOption("#worker", "demo");
  assert.deepEqual(await counts(0), ["61", "2", "2"]);
  await page.selectOption("#sample", "pl");
  await page
    .locator("#examples svg")
    .first()
    .click({ position: { x: 1, y: 6 } });
  assert.equal(
    await page.locator("#mention").evaluate((el: HTMLSelectElement) => el.selectedIndex),
    0,
  );
  assert.match(await page.locator("#examples mark").innerText(), /Szafirowej Mgły/);
  const current = await page.locator("#mention").inputValue();
  await page.getByRole("button", { name: "Previous value" }).click();
  assert.notEqual(await page.locator("#mention").inputValue(), current);
  await page.getByRole("button", { name: "Next value" }).click();
  assert.equal(await page.locator("#mention").inputValue(), current);
  await page.locator("#example-link").click();
  assert.equal(await page.locator("#examples mark").innerText(), "Duskfell Optics LLC");
  assert.deepEqual(await counts(2), ["40", "14", "85"]);
  const models = page.locator("#models tbody tr:visible");
  assert.equal(await models.count(), 12);
  const nym = page.locator('#models tr[data-id="nym-small"] td:visible');
  const nymValues = async () => (await nym.allInnerTexts()).map((value) => value.trim());
  assert.deepEqual(await nymValues(), [
    "96.3%",
    "131",
    "3",
    "2",
    "3",
    "151.1",
    "13.14",
    "750",
    "43",
    "2",
  ]);
  const plot = page.locator("#model-map");
  const result = plot.locator("output");
  assert.equal(await plot.locator(".dot").count(), 11);
  assert.match(await result.innerText(), /98\.5%/);
  await page.selectOption("#stage", "raw");
  assert.equal(await models.count(), 11);
  assert.deepEqual(await nymValues(), [
    "96.3%",
    "131",
    "5",
    "0",
    "3",
    "151.1",
    "13.14",
    "750",
    "14",
  ]);
  assert.equal(await page.locator("#plot-stage").inputValue(), "raw");
  await page.selectOption("#point", "nym");
  assert.match(await result.innerText(), /97\.8%/);
  for (const stage of ["raw", "final"]) {
    await page.selectOption("#plot-stage", stage);
    for (const axis of ["alarms", "median", "peak", "mb"]) {
      await page.selectOption("#axis", axis);
      assert.ok(
        await plot.locator(".dot").evaluateAll((dots) =>
          dots.every((dot) => {
            const { left, top } = (dot as HTMLElement).style;
            return [left, top].every((coord) => parseFloat(coord) >= 0 && parseFloat(coord) <= 100);
          }),
        ),
        stage + "/" + axis,
      );
    }
  }
  await plot.locator('.dot[value="privacy"]').click();
  assert.equal(await page.locator("#point").inputValue(), "privacy");
  assert.match(await result.innerText(), /95 of 136/);
  await page.selectOption("#subset", "person");
  assert.equal(await models.count(), 11);
  assert.match(await page.locator("#sample-count").innerText(), /65 values/);
  assert.ok(await page.locator("#slice-note").isVisible());
  assert.equal(
    (await page.locator('#models tr[data-id="gliner-x-small"] td').first().innerText()).trim(),
    "100.0%",
  );
  assert.ok(await page.locator('#models tr[data-id="privacy"]').isHidden());
  assert.match(await result.innerText(), /95 of 136/);
  await page.selectOption("#plot-stage", "raw");
  assert.equal(await page.locator("#stage").inputValue(), "raw");
  assert.equal(await models.count(), 10);
  await page.selectOption("#subset", "de");
  assert.match(await page.locator("#sample-count").innerText(), /41 values/);
  await page.selectOption("#subset", "all");
  assert.ok(await page.locator("#slice-note").isHidden());
  await page.getByRole("button", { name: "Missed", exact: true }).click();
  assert.equal(await models.first().getAttribute("data-id"), "nym-small");
  await page.selectOption("#stage", "final");
  assert.equal(await models.first().getAttribute("data-id"), "gliner-x-small");
  await page.locator("#performance summary").click();
  assert.equal(await page.locator("#performance details tbody tr:visible").count(), 12);
  assert.match(await page.locator("#performance").innerText(), /188 \/ 187/);
  await checkWidths();
  await page.getByRole("button", { name: "Dark theme" }).click();
  await checkWidths();
  await page.getByRole("link", { name: "Edition 1", exact: true }).click();
  await page.waitForURL(origin + "/benchmarks/edition-1/");
  await checkDownloads("v1", 4);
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
  await checkWidths();
  await page.getByRole("link", { name: "Latest edition" }).click();
  await page.waitForURL(origin + "/benchmarks/");
  await page.locator("header .name").click();
  await page.waitForURL(origin + "/#top");
  assert.match(await page.locator("#check").innerText(), /137 of 139/);
  await page.locator("#check").getByText("plain-text benchmark").click();
  await page.waitForURL(origin + "/benchmarks/#examples");
  assert.deepEqual(errors, []);
  console.log("Benchmark interactions, downloads and navigation passed");
} finally {
  await browser.close();
}
