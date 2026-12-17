import { execFile } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { _electron, type ElectronApplication, type Page } from "playwright";

/**
 * Leshy as the screenshots see it: the real desktop shell on a build made for the run, with a
 * profile of its own, captured with macOS's window controls (docs/website.md).
 */

export const REPOSITORY = fileURLToPath(new URL("../../", import.meta.url));
const requireFromApp = createRequire(path.join(REPOSITORY, "package.json"));
const execute = promisify(execFile);

/** The first scrub loads the 173 MB model. */
const SCRUB_TIMEOUT_MS = 120_000;
/** Fixed, so the fakes are the same in both themes and in every run. */
const SALT = "leshy.razorjack.net";

export type Theme = "light" | "dark";

/** A window's size in points. */
export interface WindowSize {
  width: number;
  height: number;
}

export interface AppSession {
  electronApp: ElectronApplication;
  page: Page;
}

/** Builds the desktop app into a folder of its own, so the repository's dist/ stays as it is. */
export const buildApp = async (appDir: string): Promise<void> => {
  const options = { cwd: REPOSITORY, maxBuffer: 16 * 1024 * 1024 };
  const tool = (name: string) => path.join(REPOSITORY, "node_modules", ".bin", name);

  await execute(process.execPath, ["scripts/fetch-model.ts", "--check"], options);
  const dist = path.join(appDir, "dist");
  await execute(tool("vp"), ["build", "--mode", "desktop", "--outDir", dist], options);
  const shell = path.join(appDir, "electron", "out");
  await execute(tool("tsc"), ["-p", "tsconfig.electron.json", "--outDir", shell], options);
  fs.copyFileSync(path.join(REPOSITORY, "package.json"), path.join(appDir, "package.json"));
};

/** Starts Leshy in one theme, runs the scenes and quits it whatever happens. */
export const withApp = async (
  { appDir, profile, theme }: { appDir: string; profile: string; theme: Theme },
  run: (session: AppSession) => Promise<void>,
): Promise<void> => {
  const electronApp = await _electron.launch({
    executablePath: requireFromApp("electron") as string,
    args: [appDir, `--user-data-dir=${profile}`, "--use-mock-keychain"],
  });
  try {
    const page = await electronApp.firstWindow();
    await page.waitForLoadState("load");
    await hideBetweenCaptures(electronApp);
    await useSettings(page, theme);
    await run({ electronApp, page });
  } finally {
    await electronApp.close();
  }
};

/** Hidden between captures, the app never receives keys typed elsewhere, but runs at full speed. */
const hideBetweenCaptures = (electronApp: ElectronApplication): Promise<void> =>
  electronApp.evaluate(({ app, BrowserWindow }) => {
    BrowserWindow.getAllWindows()[0]!.webContents.setBackgroundThrottling(false);
    app.hide();
  });

const useSettings = async (page: Page, theme: Theme): Promise<void> => {
  await page.evaluate(
    ([chosenTheme, salt]) => {
      localStorage.setItem("leshy-theme", chosenTheme!);
      localStorage.setItem("leshy-settings", JSON.stringify({ v: 1, salt }));
    },
    [theme, SALT],
  );
  await page.reload();
};

/** macOS keeps a window within its display, so a small display cannot take every scene. */
export const resizeWindow = async (
  { electronApp }: AppSession,
  wanted: WindowSize,
): Promise<void> => {
  const [width, height] = await electronApp.evaluate(({ BrowserWindow }, size) => {
    const window = BrowserWindow.getAllWindows()[0]!;
    window.setSize(size.width, size.height);
    window.center();
    return window.getSize();
  }, wanted);
  if (width !== wanted.width || height !== wanted.height)
    throw new Error(
      `the window is ${width}×${height} points, not ${wanted.width}×${wanted.height}: ` +
        "use a display with room for it",
    );
};

export const originalPane = (page: Page) => page.locator("section.pane").nth(0);
export const scrubbedPane = (page: Page) => page.locator("section.pane").nth(1);

/** Opens the text as a file and waits for the result, model included. */
export const scrub = async (page: Page, text: string, fileName = "sample.log"): Promise<void> => {
  await page.locator('input[type="file"]').setInputFiles({
    name: fileName,
    mimeType: "text/plain",
    buffer: Buffer.from(text),
  });
  await page.waitForFunction(
    (expected) => {
      const original = document.querySelector("textarea")?.value;
      const status = document.querySelector('section.pane [role="status"]')?.textContent ?? "";
      return original === expected && /\d+ replacements?/.test(status);
    },
    text,
    { timeout: SCRUB_TIMEOUT_MS },
  );
  await requireModel(page);
};

/** Without its model Leshy still answers, with a warning and more misses. */
const requireModel = async (page: Page): Promise<void> => {
  const warning = page.getByText("Rules only", { exact: false });
  if (await warning.isVisible()) throw new Error("the language model did not load");
};

/**
 * A PNG of the window as macOS draws it, without its shadow. The app comes to the front first so
 * its window controls show in color. `screencapture` needs Screen Recording permission.
 */
export const photographWindow = async (
  { page, electronApp }: AppSession,
  file: string,
): Promise<Buffer> => {
  await page.evaluate(() => document.fonts.ready.then(() => true));
  await page.evaluate(BLOCK_TYPING);
  const windowId = await electronApp.evaluate(async ({ app, BrowserWindow }) => {
    app.show();
    app.focus({ steal: true });
    await new Promise((resolve) => setTimeout(resolve, 400));
    return BrowserWindow.getAllWindows()[0]!.getMediaSourceId().split(":")[1]!;
  });
  await page.evaluate(RESTORE_FOCUS);
  try {
    await execute("screencapture", ["-x", "-o", "-t", "png", `-l${windowId}`, file]);
  } finally {
    await electronApp.evaluate(({ app }) => app.hide());
  }

  if (await page.evaluate<boolean>(ALLOW_TYPING))
    throw new Error("a key was pressed during capture. Run again without typing.");
  if (!fs.existsSync(file) || fs.statSync(file).size === 0)
    throw new Error("screencapture wrote nothing: allow Screen Recording for this terminal");
  const png = fs.readFileSync(file);
  fs.rmSync(file);
  return png;
};

// While the window is in front, a key meant for another app must not change the scene.
const BLOCK_TYPING = `
  globalThis.focusedBefore = document.activeElement;
  globalThis.wasTyped = false;
  globalThis.blockTyping = (event) => {
    event.preventDefault();
    event.stopImmediatePropagation();
    globalThis.wasTyped = true;
  };
  addEventListener("keydown", globalThis.blockTyping, true);
`;

// Coming to the front focuses the first control when nothing had the focus, which would draw a
// focus ring on it.
const RESTORE_FOCUS = `(async () => {
  const focused = globalThis.focusedBefore;
  if (document.activeElement !== focused) {
    if (focused === document.body) document.activeElement?.blur();
    else focused?.focus();
  }
  await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
})()`;

const ALLOW_TYPING = `
  removeEventListener("keydown", globalThis.blockTyping, true);
  globalThis.wasTyped;
`;
