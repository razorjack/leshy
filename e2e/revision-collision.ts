import assert from "node:assert/strict";
import { mkdtempDisposableSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { _electron, expect, type Page } from "@playwright/test";

const probe = async (page: Page, control: string) => {
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const source = page.locator("textarea");
  const output = page.locator("section:has-text('Scrubbed') .whitespace-pre-wrap");
  const fake = output.locator(".fake");
  const first = "first_name=River";
  await source.fill(first);
  await expect(fake).toHaveCount(1, { timeout: 60000 });
  const second = await fake.first().textContent();
  assert(second);
  const input = first + "\nfirst_name=" + second;
  await source.fill(input);
  await expect(fake).toHaveCount(2, { timeout: 60000 });
  const before = await output.textContent();
  assert(before);
  if (control === "text") await fake.nth(1).click();
  else {
    await button("Table").click();
    const entry = page.locator("tbody tr").filter({ has: page.getByText(second, { exact: true }) });
    await entry.first().getByRole("button", { name: "Keep", exact: true }).click();
    await button("Text").click();
  }
  const undo = page.getByTitle("Scrub it again");
  await expect(undo).toBeVisible();
  await expect(fake).toHaveCount(1);
  const after = await output.textContent();
  assert(after);
  await expect(page.getByRole("alert")).toHaveCount(0);
  await page.evaluate(() => document.documentElement.removeAttribute("data-copied"));
  await page.locator("button[title*='copies and clears']").click();
  await expect(page.locator("html")).toHaveAttribute("data-copied", after);
  await undo.click();
  await expect(undo).toHaveCount(0);
  await expect(fake).toHaveCount(2);
  assert.equal(await output.textContent(), before);
  await button("Clear text").click();
  return {
    control,
    changed: before.split("\n")[0] !== after.split("\n")[0],
    duplicate: after === "first_name=" + second + "\nfirst_name=" + second,
    copied: true,
    undo: true,
  };
};
const [out] = process.argv.slice(2);
assert(out);
const scratch = mkdtempDisposableSync(join(tmpdir(), "leshy-revision-"));
try {
  const app = await _electron.launch({
    args: [resolve("."), "--user-data-dir=" + scratch.path, "--use-mock-keychain"],
    timeout: 60000,
  });
  try {
    const page = await app.firstWindow();
    await page.waitForURL("app://leshy/");
    await page.evaluate(() =>
      Object.defineProperty(navigator, "clipboard", {
        value: {
          writeText: async (text: string) => {
            document.documentElement.dataset.copied = text;
          },
        },
      }),
    );
    const results = [];
    for (const control of ["text", "table"]) results.push(await probe(page, control));
    writeFileSync(out + "/ui.json", JSON.stringify(results, null, 2) + "\n", { flag: "wx" });
  } finally {
    await app.close();
  }
} finally {
  scratch.remove();
}
