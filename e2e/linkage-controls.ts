import assert from "node:assert/strict";
import { mkdtempDisposableSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { _electron, expect, type Page } from "@playwright/test";
import { salts } from "../scripts/studies/linkage/panel.ts";
import { json } from "../scripts/studies/revision/tables.ts";

const controls = (page: Page) => {
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const output = page.locator("section:has-text('Scrubbed') .whitespace-pre-wrap");
  const fake = output.locator(".fake");
  const salt = async (index: number) => {
    await button("Settings").click();
    const dialog = page.getByRole("dialog", { name: "Settings" });
    const input = dialog.getByLabel("Salt", { exact: true });
    await input.fill(salts[index]!);
    await input.blur();
    await dialog.getByRole("button", { name: "Close", exact: true }).click();
    await expect(dialog).toHaveCount(0);
  };
  const ready = async (count: number) => {
    await expect(fake).toHaveCount(count, { timeout: 60000 });
    await expect(page.getByRole("alert")).toHaveCount(0);
    const result = await output.textContent();
    assert(result);
    return result;
  };
  const fill = async (input: string) => {
    await page.locator("textarea").fill(input);
    return ready(input.split("\n").length);
  };
  const copy = async (expected: string) => {
    await page.evaluate(() => document.documentElement.removeAttribute("data-copied"));
    await page.locator("button[title*='copies and clears']").click();
    await expect(page.locator("html")).toHaveAttribute("data-copied", expected);
  };
  const keep = async (label: string, table: boolean) => {
    if (table) {
      await button("Table").click();
      const entry = page
        .locator("tbody tr")
        .filter({ has: page.getByText(label, { exact: true }) });
      await entry.getByRole("button", { name: "Keep", exact: true }).click();
      await button("Text").click();
    } else await fake.nth(1).click();
    const undo = page.getByTitle("Scrub it again");
    await expect(undo).toContainText(label);
    const after = await ready(1);
    await copy(after);
    await undo.click();
    await expect(undo).toHaveCount(0);
    return { after, restored: await ready(2) };
  };
  return { fill, copy, keep, salt, clear: () => button("Clear text").click() };
};
const [out] = process.argv.slice(2);
assert(out);
const scratch = mkdtempDisposableSync(join(tmpdir(), "leshy-linkage-controls-"));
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
    const ui = controls(page);
    const corrections = [];
    const releases: { input: string; salt: number; result: string; copied: boolean }[] = [];
    await ui.salt(0);
    for (const [privateWord, publicWord] of [
      ["Tevi", "Salma"],
      ["Tevi", "Idris"],
      ["Selin", "Ruben"],
      ["Selin", "Ábel"],
    ] as const) {
      const input = "first_name=" + privateWord + "\nfirst_name=" + publicWord;
      for (const table of [false, true]) {
        const before = await ui.fill(input);
        const { after, restored } = await ui.keep(publicWord, table);
        assert.equal(restored, before);
        const duplicate = after === "first_name=" + publicWord + "\nfirst_name=" + publicWord;
        corrections.push({
          input,
          control: table ? "table" : "text",
          before,
          after,
          duplicate,
          copied: true,
          undo: true,
        });
        await ui.clear();
      }
    }
    const release = async (input: string, index: number) => {
      const result = await ui.fill(input);
      await ui.copy(result);
      releases.push({ input, salt: index, result, copied: true });
      await ui.clear();
    };
    for (const order of [["Wera"], ["Ines"], ["Wera", "Ines"], ["Ines", "Wera"]]) {
      await release(order.map((n) => "first_name=" + n).join("\n"), 0);
    }
    await ui.salt(6);
    const [x, y, z] = ["Pădurilă", "Vellard", "Lenčar"] as const;
    for (const order of [[z], [x, z], [y, z], [x, y, z], [z, y, x]]) {
      await release(order.map((n) => 'last_name="' + n + '"').join("\n"), 6);
    }
    json(out, "controls", {
      version: await app.evaluate(() => process.versions.electron),
      corrections,
      releases,
    });
  } finally {
    await app.close();
  }
} finally {
  scratch.remove();
}
