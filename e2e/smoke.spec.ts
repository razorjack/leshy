import { createRequire } from "node:module";
import path from "node:path";
import { _electron, expect, test, type Page } from "@playwright/test";
import { withWindowsApp } from "./windows.ts";
import { appVersion, versionLabel } from "../src/lib/version.ts";

const executable = process.env["LESHY_EXECUTABLE"];

const checkTitleBar = async (page: Page, label: string): Promise<void> => {
  const header = page.getByRole("banner", { includeHidden: true });
  await expect(header).toHaveCSS("app-region", "drag");
  const settings = header.getByRole("button", { name: "Settings" });
  await expect(settings).toHaveCSS("app-region", "no-drag");
  await expect(header.getByRole("group", { name: "Theme" })).toHaveCSS("app-region", "no-drag");
  await settings.click();
  const dialog = page.getByRole("dialog", { name: "Settings" });
  await expect(dialog.getByText(`Leshy ${label}`, { exact: true })).toBeVisible();
  await expect(header).toHaveCSS("app-region", "no-drag");
  await page.keyboard.press("Escape");
  await expect(header).toHaveCSS("app-region", "drag");
};

const checkEquivalentValues = async (page: Page): Promise<void> => {
  const address = "Mühlenstraße 52, 50667 Köln";
  const record = {
    tag: "📦",
    reviewer: "Søren Lund",
    body: "reviewer=S%C3%B8ren+Lund&state=ok",
    from: { address },
    to: { address: address.normalize("NFD") },
    ok: true,
  };
  await page.locator("textarea").fill(JSON.stringify(record));
  const output = page.locator("section:has-text('Scrubbed') .whitespace-pre-wrap");
  await expect(output).toContainText("📦");
  const text = (await output.textContent()) ?? "";
  const { reviewer, from }: typeof record = JSON.parse(text);
  expect(reviewer).toBeTruthy();
  expect(from.address).toBeTruthy();
  expect(text.normalize("NFC")).not.toMatch(/Søren|Lund|Mühlenstraße|50667|Köln/);
  const body = new URLSearchParams({ reviewer, state: "ok" }).toString();
  expect(text).toBe(JSON.stringify({ ...record, reviewer, body, from, to: from }));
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

  await checkEquivalentValues(page);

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

// Hold the next worker reply to test shortcuts during and after a failed scan.
// Capture writes in the page so this test never changes the system clipboard.
const checkFileSwitch = async (page: Page) => {
  const modifier = await page.evaluate(() => {
    const root = document.documentElement;
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text: string) => {
          root.dataset.copied = text;
        },
      },
    });
    HTMLAnchorElement.prototype.click = function () {
      root.dataset.saved = this.download;
    };
    Worker.prototype.postMessage = function (request: { id: number }) {
      root.dataset.waiting = "true";
      window.addEventListener(
        "fail-scan",
        () => {
          const data = { kind: "error", id: request.id, message: "Test scan failed" };
          this.dispatchEvent(new MessageEvent("message", { data }));
        },
        { once: true },
      );
    };
    return navigator.platform.startsWith("Mac") ? "Meta" : "Control";
  });
  const root = page.locator("html");
  const save = page.getByRole("button", { name: "Save" });
  await save.click();
  await expect(root).toHaveAttribute("data-saved", "scrubbed.log");
  await page.keyboard.press(modifier + "+Shift+c");
  await expect(root).toHaveAttribute("data-copied", /escalate to/);
  await root.evaluate((element) => {
    element.removeAttribute("data-copied");
    element.removeAttribute("data-saved");
  });
  await page.locator('input[type="file"]').setInputFiles({
    name: "Elena-Cho.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"name":"Elena Cho"}'),
  });
  await expect(root).toHaveAttribute("data-waiting", "true");
  await expect(save).toBeDisabled();
  await page.keyboard.press(modifier + "+Shift+c");
  await page.evaluate(() => window.dispatchEvent(new Event("fail-scan")));
  await expect(page.getByRole("main").getByText("Test scan failed")).toBeVisible();
  await page.keyboard.press(modifier + "+Shift+x");
  if (executable) await page.keyboard.press(modifier + "+s");
  await expect(page.locator("textarea")).toHaveValue('{"name":"Elena Cho"}');
  await expect(save).toBeDisabled();
  expect(await root.getAttribute("data-copied")).toBeNull();
  expect(await root.getAttribute("data-saved")).toBeNull();
};

if (executable) {
  test("Electron scrubs pasted text and a CRLF log", async ({}, testInfo) => {
    const profile = testInfo.outputPath("profile");
    // A covered runner window may never paint the first frame that Chromium waits for before input.
    const args = [`--user-data-dir=${profile}`, "--use-mock-keychain", "--allow-pre-commit-input"];
    const check = async (page: Page, label: string) => {
      await expect(page).toHaveURL("app://leshy/");
      expect(await page.evaluate(() => crossOriginIsolated)).toBe(true);
      await checkTitleBar(page, label);
      await reviewSelection(page);
      await checkScrub(page);
      await checkFileSwitch(page);
    };
    if (process.platform === "win32" && executable !== "local") {
      return withWindowsApp(path.resolve(executable), args, (page) => check(page, appVersion));
    }
    if (executable === "local") args.unshift(".");
    const app = await _electron.launch({
      executablePath:
        executable === "local"
          ? createRequire(import.meta.url)("electron")
          : path.resolve(executable),
      args,
      timeout: 30_000,
    });
    try {
      const page = await app.firstWindow({ timeout: 15_000 });
      await check(page, versionLabel(await app.evaluate(({ app }) => app.getVersion())));
    } finally {
      await app.close();
    }
  });
} else {
  test("PWA scrubs pasted text and a CRLF log", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("banner")).not.toHaveCSS("app-region", "drag");
    await checkScrub(page);
    await checkFileSwitch(page);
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

  test("a cached model scrubs fresh input after an offline reload", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    await expect
      .poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)))
      .toBe(true);
    await page.locator("textarea").fill('{"reviewer":"Ava Emery","state":"first"}');
    const output = page.locator("section:has-text('Scrubbed') .whitespace-pre-wrap");
    await expect(output).toContainText('"state":"first"', { timeout: 45_000 });
    await expect(page.getByRole("alert")).toHaveCount(0);
    // Workbox can finish caching the last response after the worker posts its result.
    await expect
      .poll(() =>
        page.evaluate(async () => {
          const cache = await caches.open("leshy-models");
          return (await cache.keys()).length;
        }),
      )
      .toBeGreaterThanOrEqual(3);
    await page.context().setOffline(true);
    await page.reload();
    await checkScrub(page);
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
