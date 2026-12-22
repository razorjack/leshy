import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { chromium, expect, type Page } from "@playwright/test";

// On Windows CI Playwright can stall after connecting to both debuggers.
// Start the packaged app normally and attach only to its Chromium renderer.
export const withWindowsApp = async (
  executable: string,
  args: string[],
  check: (page: Page) => Promise<void>,
): Promise<void> => {
  const child = spawn(executable, [...args, "--remote-debugging-port=0"], {
    stdio: ["ignore", "inherit", "pipe"],
  });
  const lines = createInterface({ input: child.stderr });
  try {
    const endpoint = await new Promise<string>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("Timed out waiting for DevTools")), 15000);
      lines.once("close", () => clearTimeout(timer));
      child.once("error", reject);
      lines.once("close", () => reject(new Error("Leshy closed before DevTools started")));
      lines.on("line", (line) => {
        const match = line.match(
          /^DevTools listening on (ws:\/\/127\.0\.0\.1:\d+\/devtools\/browser\/\S+)$/,
        );
        if (match) {
          clearTimeout(timer);
          resolve(match[1]!);
        } else console.error(line);
      });
    });
    const targets = new URL("/json/list", endpoint);
    targets.protocol = "http:";
    await expect
      .poll(
        async () => {
          const response = await fetch(targets);
          const pages: { url: string }[] = await response.json();
          return pages.map((page) => page.url);
        },
        { timeout: 15_000 },
      )
      .toContain("app://leshy/");
    const browser = await chromium.connectOverCDP(endpoint, { timeout: 15_000, noDefaults: true });
    try {
      const context = browser.contexts()[0]!;
      const page = context.pages()[0] ?? (await context.waitForEvent("page", { timeout: 15_000 }));
      await check(page);
    } finally {
      await browser.close();
    }
  } finally {
    lines.close();
    child.kill();
  }
};
