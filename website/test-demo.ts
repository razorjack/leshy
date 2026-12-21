import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import { chromium } from "playwright";

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  const origin = "https://leshy.test";
  const requests: string[] = [];
  let bytes = 0;
  let failDownload = false;
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    assert.equal(url.origin, origin);
    assert.equal(url.search, "");
    assert.equal(route.request().method(), "GET");
    const path = url.pathname === "/" ? "/index.html" : url.pathname;
    if (path.startsWith("/demo/")) {
      requests.push(path);
      if (failDownload && path === "/demo/weights.bin") return route.abort();
      const data = await readFile("dist" + path);
      bytes += /\.(js|css|html)$/.test(path) ? gzipSync(data).length : data.length;
    }
    await route.fulfill({ path: "dist" + path });
  });

  await page.goto(origin);
  const launch = page.getByRole("button", { name: "Try in browser" });
  assert.equal(await page.getByText(/11 MB download/).isVisible(), true);
  const warning = page.locator("#demo-limit");
  assert.equal(await warning.isVisible(), true);
  assert.match(await warning.innerText(), /lightweight Newmean Small model and may miss/);
  const demoCard = "https://huggingface.co/newmean-ai/pii-small";
  const desktopCard = "https://huggingface.co/knowledgator/gliner-x-small";
  const demoLink = warning.getByRole("link", { name: "Newmean Small" });
  assert.equal(await demoLink.getAttribute("href"), demoCard);
  assert.equal(await demoLink.getAttribute("target"), "_blank");
  assert.equal(
    await page.getByRole("link", { name: "GLiNER X-Small" }).getAttribute("href"),
    desktopCard,
  );
  assert.equal(await launch.getAttribute("aria-describedby"), "demo-size demo-limit");
  await page.context().route(demoCard, (route) => route.fulfill({ body: "Model card" }));
  const popup = page.waitForEvent("popup");
  await demoLink.click();
  const modelPage = await popup;
  assert.equal(modelPage.url(), demoCard);
  await modelPage.close();
  assert.equal(await page.locator("iframe").count(), 0);
  assert.equal(requests.length, 0);
  await launch.click();
  const app = page.frameLocator("#demo iframe");
  const input = app.getByLabel("Original text");
  const output = app.locator("section:has-text('Scrubbed') .whitespace-pre-wrap");
  await output.filter({ hasText: "payment failed" }).waitFor();
  assert.match(await input.inputValue(), /Maya Bennett/);
  assert.doesNotMatch(await output.innerText(), /Maya Bennett|4242 4242 4242 4242/);
  assert.equal(await app.getByRole("alert").count(), 0);
  assert.ok(requests.includes("/demo/weights.bin"));
  assert.ok(bytes < 11_500_000, "Update the download estimate and test budget");
  console.log("Demo bytes with gzip for HTML, CSS and JS:", bytes);

  await page.getByText("Compare models and benchmark results").click();
  const comparison = page.locator("#demo table");
  assert.equal(
    await comparison.getByRole("link", { name: "Newmean Small" }).getAttribute("href"),
    demoCard,
  );
  assert.equal(
    await comparison.getByRole("link", { name: "GLiNER X-Small" }).getAttribute("href"),
    desktopCard,
  );

  assert.deepEqual(await comparison.locator("tbody td:last-child").allInnerTexts(), [
    "87.1%",
    "98.6%",
  ]);
  assert.equal(
    await page
      .locator("#demo")
      .getByRole("link", { name: "plain-text benchmark" })
      .getAttribute("href"),
    "/benchmarks/#examples",
  );
  const loaded = requests.length;
  const prefix = "status=ok\n".repeat(180) + "📦 Cafe\u0301\n";
  await input.fill(prefix + "handed over to Carol Johnson");
  await output.filter({ hasText: "handed over" }).waitFor();
  const scrubbed = await output.textContent();
  assert.ok(scrubbed && scrubbed.startsWith(prefix));
  assert.doesNotMatch(scrubbed, /Carol Johnson/);
  assert.equal(requests.length, loaded);
  assert.equal(await page.evaluate(() => localStorage.getItem("leshy-settings")), null);
  await input.press("Escape");
  await page.locator("#demo iframe").waitFor({ state: "detached" });

  failDownload = true;
  await launch.click();
  await app.getByRole("alert").waitFor();
  assert.equal(await app.getByRole("button", { name: "Copy", exact: true }).isEnabled(), false);
  await page.getByRole("button", { name: "Close demo" }).click();
  await page.locator("#demo iframe").waitFor({ state: "detached" });
} finally {
  await browser.close();
}
