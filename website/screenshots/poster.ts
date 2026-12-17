import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { chromium, type Page } from "playwright";
import { picturesOf } from "./manifest.ts";

/** Pictures made from the screenshots: the social preview and a sheet to review a run. */

const SOCIAL_PAGE = new URL("social.html", import.meta.url);
const SOCIAL_SIZE = { width: 1200, height: 630 };

/** Writes social.png, what a link to the website shows on other sites. */
export const drawSocialPicture = (folder: string): Promise<void> =>
  withPage(SOCIAL_SIZE, async (page) => {
    await page.goto(SOCIAL_PAGE.href);
    const picture = pathToFileURL(path.join(folder, "scrub-dark.webp")).href;
    await page.locator(".window").evaluate(async (image: HTMLImageElement, source) => {
      image.src = source;
      await Promise.all([...document.images].map((shown) => shown.decode()));
      await document.fonts.ready;
    }, picture);
    await page.screenshot({ path: path.join(folder, "social.png") });
  });

/** Every picture on one sheet, light beside dark, to look a run over before it is committed. */
export const drawContactSheet = async (
  folder: string,
  scenes: string[],
  file: string,
): Promise<void> => {
  const image = (name: string) => `<img src="${pathToFileURL(path.join(folder, name)).href}">`;
  const shown = (name: string) => !/-(light|dark)\.webp$/.test(name);
  const rows = scenes.map(
    (scene) => `<h2>${scene}</h2><div>${picturesOf(scene).filter(shown).map(image).join("")}</div>`,
  );
  const html = `<!doctype html><meta charset="utf-8"><style>
    body { margin: 24px; background: #777; font: 16px sans-serif; }
    div { display: grid; grid-template-columns: 5fr 3fr 5fr 3fr; gap: 12px; align-items: start; }
    img { width: 100%; }
  </style>${rows.join("")}`;

  fs.mkdirSync(path.dirname(file), { recursive: true });
  // The sheet is a file, since a page without an address may not show pictures from disk.
  const page = file.replace(/\.png$/, ".html");
  fs.writeFileSync(page, html);
  await withPage({ width: 1800, height: 1000 }, async (sheet) => {
    await sheet.goto(pathToFileURL(page).href);
    await sheet.screenshot({ path: file, fullPage: true });
  });
};

const withPage = async (
  viewport: { width: number; height: number },
  draw: (page: Page) => Promise<void>,
): Promise<void> => {
  const browser = await chromium.launch();
  try {
    await draw(await browser.newPage({ viewport }));
  } finally {
    await browser.close();
  }
};
