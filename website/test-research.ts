import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium } from "playwright";
import { studies, type Article } from "./src/data/research.ts";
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
  assert.deepEqual(
    await page.locator("article h2 a").allTextContents(),
    studies.map((article) => article.title),
  );
  assert.equal(await page.locator("article figure").count(), studies.length);

  const references = async (article: Article) => {
    const versions = article.history.map((item) => item.source);
    assert.deepEqual(
      await page
        .locator("#revisions a")
        .evaluateAll((anchors) => anchors.map((a) => a.getAttribute("href"))),
      versions,
    );
    const repo = LINKS.repository + "/blob/" + article.current.commit + "/";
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
        if (!link.startsWith(LINKS.repository) || versions.slice(1).includes(link)) continue;
        assert.ok(link.startsWith(repo), link);
        await readFile("../" + link.slice(repo.length).split("#")[0]);
      }
    }
  };

  const expected = {
    "unique-pseudonym": {
      section: "how-a-third-person-loses-a-name",
      tables: 3,
      blocks: 4,
      figures: 1,
      alt: /Braxton.*Ines first, Wera appears as Della/,
    },
    "false-positives": {
      section: "giving-the-evidence-back",
      tables: 3,
      blocks: 5,
      figures: 1,
      alt: /all eleven losses/,
    },
    "terminal-styling": {
      section: "one-invoice-all-32-orders",
      tables: 5,
      blocks: 4,
      figures: 1,
      alt: /sixteen A-first invoices/,
    },
    "model-ranking": {
      section: "results",
      tables: 9,
      blocks: 2,
      figures: 4,
      alt: /16 changed controls.*591.*145/,
    },
  };
  for (const article of studies) {
    const { section, tables, blocks, figures, alt } = expected[article.slug];
    await page.getByRole("link", { name: "Read the draft: " + article.title }).click();
    await page.waitForURL(origin + article.href);
    await widths();
    assert.equal(await page.locator("h1").innerText(), article.title);
    assert.equal(await page.locator("main h1").count(), 1);
    assert.equal(
      await page.locator(".meta strong").innerText(),
      "Draft v" + article.current.version,
    );
    assert.doesNotMatch(await page.locator("main").innerText(), /Unpublished/);
    assert.equal(await page.locator(".paper table").count(), tables);
    assert.equal(await page.locator(".paper pre").count(), blocks);
    if (article.slug === "model-ranking") {
      assert.match(
        await page.locator(".paper").innerText(),
        /Desktop\s+v0\.9\.1 uses this original lookup/,
      );
    }
    const images = page.locator(".paper img");
    assert.equal(await images.count(), figures);
    assert.equal(await images.and(page.getByAltText(alt)).count(), 1);
    for (const image of await images.all()) {
      await image.scrollIntoViewIfNeeded();
      await image.evaluate((img: HTMLImageElement) => img.decode());
      assert.ok(await image.getAttribute("alt"));
    }
    await references(article);
    await page.locator(`aside a[href="#${section}"]`).click();
    await page.waitForSelector(`aside a[aria-current][href="#${section}"]`);
    await page.getByRole("button", { name: "Dark theme" }).click();
    await page.setViewportSize({ width: 390, height: 844 });
    const firstFigure = images.first();
    const fits = () =>
      firstFigure.evaluate((image) => image.clientWidth <= image.parentElement!.clientWidth);
    assert.ok(await fits());
    await page.getByRole("button", { name: "Enlarge figure" }).first().click();
    assert.ok(!(await fits()));
    await page.getByRole("button", { name: "Fit figure to screen" }).click();
    assert.ok(await fits());
    await page.locator("summary").click();
    await page.locator('details a[href="#revisions"]').click();
    await page.waitForURL(origin + article.href + "#revisions");
    assert.ok(
      await page
        .locator("#revisions")
        .evaluate((el) => el.getBoundingClientRect().top < innerHeight),
    );
    await page.getByRole("button", { name: "Menu" }).click();
    await page.locator("#navigation").getByRole("link", { name: "Research" }).click();
    await page.waitForURL(origin + LINKS.research);
    assert.equal(await page.locator("html.dark").count(), 1);
    await page.getByRole("button", { name: "Light theme" }).click();
  }
  assert.deepEqual(errors, []);
  console.log("Research navigation, articles, references, figures and responsive layouts passed");
} finally {
  await browser.close();
}
