import path from "node:path";
import { _electron, expect, test, type Page } from "@playwright/test";

const executable = process.env["LESHY_EXECUTABLE"];

const checkTitleBar = async (page: Page): Promise<void> => {
  const header = page.getByRole("banner", { includeHidden: true });
  await expect(header).toHaveCSS("app-region", "drag");
  const settings = header.getByRole("button", { name: "Settings" });
  await expect(settings).toHaveCSS("app-region", "no-drag");
  await expect(header.getByRole("group", { name: "Theme" })).toHaveCSS("app-region", "no-drag");
  await settings.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(header).toHaveCSS("app-region", "no-drag");
  await page.keyboard.press("Escape");
  await expect(header).toHaveCSS("app-region", "drag");
};

const checkScrub = async (page: Page): Promise<void> => {
  await page
    .locator("textarea")
    .fill(
      '{"user":{"id":42,"email":"jan.kowalski@gmail.com","full_name":"Jan Kowalski","phone":"+48 601 234 567","address":"ul. Piękna 12/4, 00-001 Warszawa","pesel":"44051401359"}}',
    );

  const output = page.locator("section:has-text('Scrubbed') .whitespace-pre-wrap");
  await expect(output).toContainText('"id":42', { timeout: 45_000 });
  await expect(output).toContainText(/@[a-z0-9-]+\.example/);
  await expect(output).not.toContainText("jan.kowalski@gmail.com");
  await expect(output).not.toContainText("44051401359");

  // Only the model can find these names. An initialized GPU session can still
  // return no detections, which the keyed sample above cannot catch.
  const log =
    '{"assignee":"Bob Smith","note":"escalate to Carol Johnson if unpaid","status":"open"}\r\n';
  await page.locator('input[type="file"]').setInputFiles({
    name: "zgłoszenie 1.log",
    mimeType: "text/plain",
    buffer: Buffer.from(log),
  });
  await expect(output).toContainText("escalate to");
  await expect(output).not.toContainText(/Bob Smith|Carol Johnson/);
  expect(await output.textContent()).toMatch(/"status":"open"}\r\n$/);
};

if (executable) {
  test("packaged Electron scrubs pasted text and a CRLF log", async ({}, testInfo) => {
    const profile = testInfo.outputPath("profile");
    const app = await _electron.launch({
      executablePath: path.resolve(executable),
      args: [`--user-data-dir=${profile}`],
    });
    try {
      const page = await app.firstWindow();
      await expect(page).toHaveURL("app://leshy/");
      expect(await page.evaluate(() => crossOriginIsolated)).toBe(true);
      await checkTitleBar(page);
      await checkScrub(page);
    } finally {
      await app.close();
    }
  });
} else {
  test("PWA scrubs pasted text and a CRLF log", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("banner")).not.toHaveCSS("app-region", "drag");
    await checkScrub(page);
  });
}
