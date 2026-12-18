import { type AppSession, originalPane, scrub, scrubbedPane, type WindowSize } from "./app.ts";
import { PAYMENT_FAILURE } from "../../src/lib/demo.ts";
import { CODENAME, CODENAME_LOG } from "./documents.ts";
import { around, type Rect } from "./picture.ts";

/** A state of the app. `show` brings it up and returns the part its close-up shows. */
export interface Scene {
  window: WindowSize;
  show: (session: AppSession) => Promise<Rect>;
}

const WIDE = { width: 1360, height: 770 };
const COMPACT = { width: 900, height: 580 };
const CLOSE_UP_MARGIN = 12;
const SCROLL_SETTLE_MS = 300;

const showScrub = async ({ page }: AppSession): Promise<Rect> => {
  await scrub(page, PAYMENT_FAILURE, "payment-failed.log");
  return around(scrubbedPane(page), CLOSE_UP_MARGIN);
};

const showTable = async ({ page }: AppSession): Promise<Rect> => {
  await scrub(page, PAYMENT_FAILURE, "payment-failed.log");
  await page.getByRole("button", { name: "Table" }).click();
  const closeUp = await around(scrubbedPane(page), CLOSE_UP_MARGIN);
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  return closeUp;
};

/** One mention of the codename selected, with the button that redacts them all. */
const showRedact = async ({ page }: AppSession): Promise<Rect> => {
  await page.getByRole("button", { name: "Text", exact: true }).click();
  await scrub(page, CODENAME_LOG, "deploy.log");
  await page.locator("textarea").evaluate((area: HTMLTextAreaElement, word) => {
    const start = area.value.indexOf(word);
    area.focus();
    area.setSelectionRange(start, start + word.length);
  }, CODENAME);
  await page.getByRole("button", { name: "Redact all matches" }).waitFor();
  return around(originalPane(page), CLOSE_UP_MARGIN);
};

/** The detectors' switches, one rule of the user's own and a second one being written. */
const showSettings = async ({ page }: AppSession): Promise<Rect> => {
  await page.getByRole("button", { name: "Settings" }).click();
  const dialog = page.getByRole("dialog");
  const rules = dialog.locator("div.space-y-2", { hasText: "Your rules" });
  const label = rules.getByPlaceholder("Label");
  await label.fill("Badge number");
  await rules.getByPlaceholder(/^Key pattern/).fill("^badge_no$");
  await rules.getByRole("button", { name: "Add rule" }).click();
  await label.fill("Support ticket");
  await rules.getByPlaceholder(/^Text pattern/).fill(String.raw`\bTKT-\d{6}\b`);

  // The dialog keeps the focus inside itself and scrolls to whatever has it, so it takes it.
  await dialog.evaluate((element) => element.focus({ preventScroll: true }));
  await rules.evaluate((element) => {
    element.style.scrollMarginBottom = "16px";
    element.scrollIntoView({ block: "end" });
  });
  await page.waitForTimeout(SCROLL_SETTLE_MS);
  return around(dialog, CLOSE_UP_MARGIN);
};

/** In the order they run: each starts from the page the one before it left. */
export const SCENES: Record<string, Scene> = {
  scrub: { window: WIDE, show: showScrub },
  table: { window: WIDE, show: showTable },
  redact: { window: COMPACT, show: showRedact },
  settings: { window: COMPACT, show: showSettings },
};
