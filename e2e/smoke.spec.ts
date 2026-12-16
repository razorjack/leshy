import { createRequire } from "node:module";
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
  await expect(page.getByRole("alert")).toHaveCount(0);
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
  test("Electron scrubs pasted text and a CRLF log", async ({}, testInfo) => {
    const profile = testInfo.outputPath("profile");
    const app = await _electron.launch({
      executablePath:
        executable === "local"
          ? createRequire(import.meta.url)("electron")
          : path.resolve(executable),
      args:
        executable === "local"
          ? [".", `--user-data-dir=${profile}`]
          : [`--user-data-dir=${profile}`],
    });
    try {
      const page = await app.firstWindow();
      await expect(page).toHaveURL("app://leshy/");
      expect(await page.evaluate(() => crossOriginIsolated)).toBe(true);
      await checkTitleBar(page);
      await checkScrub(page);
      await reviewSelection(page);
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

const reviewSelection = async (page: Page) => {
  const input = page.locator("textarea");
  await input.fill("id=47126 id=47126");
  const output = page.locator("section:has-text('Scrubbed') .whitespace-pre-wrap");
  await expect(output).toContainText("47126", { timeout: 45_000 });
  await input.evaluate((area: HTMLTextAreaElement) => area.setSelectionRange(3, 8));
  await page.getByRole("button", { name: "Redact all matches" }).click();
  await expect(output).toContainText(/^id=\d+ id=\d+|^id=redacted_/);
  await expect(output).not.toContainText("47126");
  await page.getByRole("button", { name: "Clear text" }).click();
  await expect(page.getByRole("button", { name: "Copy", exact: true })).toBeDisabled();
};

if (!executable) {
  test("manual redaction overrides database preservation", async ({ page }) => {
    await page.goto("/");
    await reviewSelection(page);
  });

  test.describe("offline first use", () => {
    test.use({ serviceWorkers: "block" });
    test("model failure requires review before copying or saving", async ({ page }) => {
      await page.context().route("**/models/**", (route) => route.abort());
      await page.goto("/");
      await page.locator("textarea").fill("name=Elena");
      const reviewed = page.getByRole("checkbox", { name: "Reviewed" });
      await expect(reviewed).toBeVisible();
      const copy = page.getByRole("button", { name: "Copy", exact: true });
      await expect(copy).toBeDisabled();
      await expect(page.getByRole("button", { name: "Save" })).toBeDisabled();
      await reviewed.check();
      await expect(copy).toBeEnabled();
      await page.locator("textarea").fill("name=Sam");
      await expect(copy).toBeDisabled();
      await expect(reviewed).not.toBeChecked();
    });
  });
}
