import { defineConfig, devices } from "@playwright/test";

// Playwright stays optional (ADR-0006). A packaged shell serves its own assets.
const desktop = Boolean(process.env["LESHY_EXECUTABLE"]);

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  use: { baseURL: "http://localhost:4173" },
  webServer: desktop
    ? undefined
    : {
        command: "npm run build && npm run preview",
        url: "http://localhost:4173",
        timeout: 120_000,
        reuseExistingServer: true,
      },
  projects: desktop
    ? [{ name: "electron" }]
    : [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
