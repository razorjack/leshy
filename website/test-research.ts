import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";
import { evidence, ranking, upcoming } from "./src/data/research.ts";
import { LINKS } from "./src/data/site.ts";

const origin = "https://leshy.test";
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  page.setDefaultTimeout(5000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    assert.equal(url.origin, origin);
    const path = url.pathname.endsWith("/") ? url.pathname + "index.html" : url.pathname;
    return route.fulfill({ path: "dist" + path });
  });

  const widths = async () => {
    await page.evaluate(() => document.fonts.ready);
    for (const width of [320, 390, 768, 981, 1024, 1141, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      const nav = page.locator("header .sections a");
      if (width > 980)
        assert.ok(await nav.evaluateAll((links) => links.every((a) => a.clientHeight < 50)));
    }
  };

  await page.goto(origin + "/");
  await page.locator("header .sections").getByRole("link", { name: "Research" }).click();
  await page.waitForURL(origin + LINKS.research);
  await widths();
  assert.equal(await page.locator("main h3").count(), 2);
  assert.deepEqual(
    await page
      .locator(".upcoming a")
      .evaluateAll((links) => links.map((a) => a.getAttribute("href"))),
    upcoming.map((item) => item.notes),
  );
  await page.getByRole("link", { name: "Read the draft" }).click();
  await page.waitForURL(origin + ranking.href);
  await widths();
  assert.equal(await page.locator("h1").innerText(), ranking.title);
  assert.equal(await page.locator("main h1").count(), 1);
  assert.equal(await page.locator(".paper table").count(), 9);
  assert.equal(await page.locator(".paper pre").count(), 2);
  const images = await page.locator(".paper img").all();
  assert.equal(images.length, 4);
  assert.match(
    await page.locator(".paper").innerText(),
    /Desktop\s+v0\.9\.1 uses this original lookup/,
  );
  assert.match((await images[2]!.getAttribute("alt")) ?? "", /16 changed controls.*591.*145/);
  assert.deepEqual(
    await page
      .locator("#revisions a")
      .evaluateAll((anchors) => anchors.map((a) => a.getAttribute("href"))),
    [ranking.source, ranking.firstDraft],
  );
  for (const image of images) {
    await image.scrollIntoViewIfNeeded();
    await image.evaluate((img: HTMLImageElement) => img.decode());
    assert.ok(await image.getAttribute("alt"));
  }
  const repo = new URL(evidence).pathname.split("/docs/")[0] + "/";
  const links = await page
    .locator("article a")
    .evaluateAll((anchors) => anchors.map((a) => a.getAttribute("href")));
  for (const link of links) {
    assert.ok(link);
    if (link.startsWith("#")) {
      assert.equal(await page.locator(link).count(), 1, link);
    } else if (link !== LINKS.research) {
      const url = new URL(link);
      assert.equal(url.protocol, "https:");
      if (link.startsWith(LINKS.repository) && link !== ranking.firstDraft) {
        assert.ok(url.pathname.startsWith(repo), link);
        await readFile("../" + url.pathname.slice(repo.length));
      }
    }
  }
  await page.locator('aside a[href="#results"]').click();
  await page.waitForSelector('aside a[aria-current][href="#results"]');
  await page.getByRole("button", { name: "Dark theme" }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator("summary").click();
  await page.locator('details a[href="#revisions"]').click();
  await page.waitForURL(origin + ranking.href + "#revisions");
  assert.ok(
    await page.locator("#revisions").evaluate((el) => el.getBoundingClientRect().top < innerHeight),
  );
  await page.getByRole("button", { name: "Menu" }).click();
  await page.locator("#navigation").getByRole("link", { name: "Research" }).click();
  await page.waitForURL(origin + LINKS.research);
  assert.equal(await page.locator("html.dark").count(), 1);
  assert.deepEqual(errors, []);
  console.log("Research navigation, article, references, figures and responsive layouts passed");
} finally {
  await browser.close();
}
