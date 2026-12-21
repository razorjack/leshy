import assert from "node:assert/strict";
import { cpSync, existsSync, mkdtempDisposableSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join, resolve, sep } from "node:path";
import { _electron, chromium, type Page } from "@playwright/test";

export const models = ["gliner", "nym", "demo"] as const;
export type Model = (typeof models)[number];
export const desktop = resolve(".benchmark/s2/desktop");
export const demo = resolve("website/public/demo");
export const bundle = (model: Model) => {
  const root = model === "demo" ? demo : join(desktop, "dist");
  const files = readdirSync(join(root, "assets")).filter((file) =>
    /^detect\.worker-.*\.js$/.test(file),
  );
  assert.equal(files.length, 1);
  return "assets/" + files[0]!;
};

export interface Host {
  page: Page;
  version: string;
  worker: string;
  memory: () => Promise<number[]>;
}
type Action<T> = (host: Host) => Promise<T>;

const browser = async <T>(missing: boolean, action: Action<T>) => {
  const app = await chromium.launch({ headless: true });
  try {
    const page = await app.newPage();
    const origin = "http://127.0.0.1:4173";
    // Fulfill from the built demo only. Never fall through to a network request.
    await page.context().route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== origin || !url.pathname.startsWith("/demo/")) return route.abort();
      const path = resolve(demo, url.pathname.slice(6) || "index.html");
      if (
        !path.startsWith(demo + sep) ||
        !existsSync(path) ||
        (missing && basename(path) === "weights.bin")
      )
        return route.fulfill({ status: 404 });
      return route.fulfill({ path });
    });
    await page.goto(origin + "/demo/");
    return await action({
      page,
      version: app.version(),
      worker: bundle("demo"),
      memory: async () => [],
    });
  } finally {
    await app.close();
  }
};

export const withHost = async <T>(model: Model, missing: boolean, action: Action<T>) => {
  if (model === "demo") return browser(missing, action);
  const scratch = mkdtempDisposableSync(join(tmpdir(), "leshy-s2-"));
  try {
    const root = missing ? join(scratch.path, "app") : desktop;
    if (missing) {
      for (const file of ["package.json", "dist", "electron/out"])
        cpSync(join(desktop, file), join(root, file), {
          recursive: true,
          filter: (p) => basename(p) !== "models",
        });
    }
    const app = await _electron.launch({
      args: [root, "--user-data-dir=" + join(scratch.path, "profile"), "--use-mock-keychain"],
      timeout: 60000,
    });
    try {
      const page = await app.firstWindow({ timeout: 60000 });
      await page.waitForURL("app://leshy/");
      const version = await app.evaluate(() => process.versions.electron);
      const worker = model === "nym" ? "assets/nym.worker.js?cache" : bundle(model);
      const memory = () =>
        app.evaluate(({ app }) =>
          app
            .getAppMetrics()
            .filter((m) => m.type === "Tab")
            .map((m) => m.memory.peakWorkingSetSize),
        );
      return await action({ page, worker, version, memory });
    } finally {
      await app.close();
    }
  } finally {
    scratch.remove();
  }
};
