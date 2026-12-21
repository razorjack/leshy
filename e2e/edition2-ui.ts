import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { sources } from "../scripts/climb/identity.ts";
import { withHost } from "./edition2-host.ts";

const controls = (page: Page) => {
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const input = page.locator("textarea");
  const output = page.locator("section:has-text('Scrubbed') .whitespace-pre-wrap");
  const ready = async () => {
    await expect(button("Copy")).toBeEnabled({ timeout: 90000 });
    await expect(button("Save")).toBeEnabled();
    await expect(page.getByRole("alert")).toHaveCount(0);
  };
  return { button, input, output, ready };
};

const corrections = async (page: Page) => {
  const { button, input, output, ready } = controls(page);
  const address = "mary@example.test";
  const source = "to=" + address + "\ncc=" + address;
  for (const table of [false, true]) {
    await input.fill(source);
    await ready();
    const fakes = output.locator(".fake");
    await expect(fakes).toHaveCount(2);
    const original = await output.textContent();
    assert(original && !original.includes(address));
    if (table) {
      await button("Table").click();
      await button("Keep").first().click();
      await button("Text").click();
    } else await fakes.first().click();
    const restore = page.getByTitle("Scrub it again");
    await expect(restore).toContainText(address);
    await ready();
    await expect(output).toHaveText(source);
    await restore.click();
    await ready();
    await expect(output).toHaveText(original);
    await button("Clear text").click();
    await expect(button("Copy")).toBeDisabled();
  }
  await input.fill("id=47126 id=47126");
  await ready();
  await expect(output).toHaveText("id=47126 id=47126");
  await input.evaluate((field: HTMLTextAreaElement) => field.setSelectionRange(3, 8));
  await button("Redact all matches").click();
  await ready();
  await expect(output.locator(".fake")).toHaveCount(2);
  await expect(output).not.toContainText("47126");
  await button("Clear text").click();
  await expect(button("Copy")).toBeDisabled();
};

const fallback = async (page: Page) => {
  const { button, input, output } = controls(page);
  const reviewed = page.getByRole("checkbox", { name: "Reviewed" });
  for (const name of ["Elena", "Sam"]) {
    await input.fill("name=" + name + " status=ok");
    await expect(output).toContainText("status=ok", { timeout: 90000 });
    await expect(page.getByRole("alert")).toContainText("Rules only");
    await expect(reviewed).not.toBeChecked();
    for (const action of ["Copy", "Save"]) await expect(button(action)).toBeDisabled();
    await reviewed.check();
    for (const action of ["Copy", "Save"]) await expect(button(action)).toBeEnabled();
  }
};

assert.equal(process.env.LESHY_LOAD, "shared");
for (const model of ["gliner", "demo"] as const) {
  for (const missing of [false, true]) {
    await withHost(model, missing, async ({ page, version }) => {
      if (missing) await fallback(page);
      else await corrections(page);
      console.log(model, version, missing ? "fallback" : "corrections", "passed");
    });
  }
}
writeFileSync(
  ".benchmark/s2/checks/ui.json",
  JSON.stringify({
    source: sources(["e2e/edition2-ui.ts", "e2e/edition2-host.ts"]),
    models: ["gliner", "demo"],
    passed: ["text", "table", "restore", "redact", "clear", "fallback", "review", "invalidate"],
  }),
  { flag: "wx" },
);
