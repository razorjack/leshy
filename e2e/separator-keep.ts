import assert from "node:assert/strict";
import { copyFileSync, cpSync, mkdtempDisposableSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { _electron, expect, type Page } from "@playwright/test";
import { separatorCases } from "../scripts/studies/separator-cases.ts";

const study = process.argv[2];
assert(study && /^[a-z0-9-]+$/.test(study));
const source = resolve(".benchmark", study, "desktop");
const { input } = separatorCases("infra").find((r) => r.id === "rollout-shell/0/person/block")!;

const checkKeep = async (page: Page, candidate: boolean, table: boolean) => {
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const output = page.locator("section:has-text('Scrubbed') .whitespace-pre-wrap");
  const ready = async () => {
    await expect(button("Copy")).toBeEnabled({ timeout: 60000 });
    await expect(page.getByRole("alert")).toHaveCount(0);
  };
  await page.locator("textarea").fill(input);
  await ready();
  const fake = output.locator(".fake");
  await expect(fake).toHaveCount(1);
  const before = await output.textContent();
  const value = candidate ? "Idra" : ": Idra";
  if (table) {
    await button("Table").click();
    await expect(page.locator("tbody td").first()).toHaveText(value);
    await button("Keep").click();
    await button("Text").click();
  } else {
    await fake.click();
  }
  await expect(page.getByTitle("Scrub it again")).toContainText(value);
  await ready();
  if (candidate) {
    await expect(fake).toHaveCount(1);
    expect(await output.textContent()).toBe(before);
  } else {
    await expect(fake).toHaveCount(0);
    await expect(output).toContainText("Approved by: Idra Mornell");
  }
  console.log({ candidate, table, remaining: await fake.count() });
  await button("Clear text").click();
  await expect(button("Copy")).toBeDisabled();
};

const run = async (root: string, candidate: boolean) => {
  const profile = mkdtempDisposableSync(join(tmpdir(), "leshy-separator-profile-"));
  try {
    const app = await _electron.launch({
      args: [root, "--user-data-dir=" + profile.path, "--use-mock-keychain"],
      timeout: 60000,
    });
    try {
      const page = await app.firstWindow();
      await page.waitForURL("app://leshy/");
      await checkKeep(page, candidate, false);
      await checkKeep(page, candidate, true);
    } finally {
      await app.close();
    }
  } finally {
    profile.remove();
  }
};

await run(source, false);
const scratch = mkdtempDisposableSync(join(tmpdir(), "leshy-separator-app-"));
try {
  for (const path of ["package.json", "dist", "electron/out"])
    cpSync(join(source, path), join(scratch.path, path), { recursive: true });
  const assets = join(scratch.path, "dist/assets");
  const files = readdirSync(assets).filter((f) => /^detect\.worker-.*\.js$/.test(f));
  assert.equal(files.length, 1);
  copyFileSync(join(assets, "extension.worker.js"), join(assets, files[0]!));
  await run(scratch.path, true);
} finally {
  scratch.remove();
}
