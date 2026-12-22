import assert from "node:assert/strict";
import { mkdtempDisposableSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { _electron, expect, type Page } from "@playwright/test";
import { scan } from "./edition2-scan.ts";
import { panel, expand, type Example } from "../scripts/studies/transfer/incidents.ts";
import { verifyEdits } from "../scripts/edition2/application.ts";
import { digest } from "../scripts/climb/score.ts";

const [dir, out] = process.argv.slice(2);
assert(dir && out);
const rows = panel().flatMap(expand);
const batch = JSON.parse(readFileSync(dir + "/keep.json", "utf8")) as {
  corpus: string;
  requests: { index: number; label: string; baseline: string; kept: string }[];
};
assert.equal(batch.corpus, digest(rows));
const files = readdirSync("dist/assets").filter((f) => /^detect\.worker-.*\.js$/.test(f));
assert.equal(files.length, 1);
const worker = "assets/" + files[0]!;
const version = JSON.parse(readFileSync("package.json", "utf8")).version;

const checkControl = async (page: Page, row: Example, table: boolean) => {
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const label = row.input.slice(row.local.start, row.local.end);
  const remote = row.input.slice(row.remote.start, row.remote.end);
  const output = page.locator("section:has-text('Scrubbed') .whitespace-pre-wrap");
  const ready = async () => {
    await expect(button("Copy")).toBeEnabled({ timeout: 60000 });
    await expect(page.getByRole("alert")).toHaveCount(0);
  };
  await page.locator("textarea").fill(row.input);
  await ready();
  const before = await output.textContent();
  assert(before && !before.includes(remote));
  if (table) {
    await button("Table").click();
    const entry = page.locator("tbody tr").filter({ has: page.getByText(label, { exact: true }) });
    await entry.getByRole("button", { name: "Keep", exact: true }).click();
    await button("Text").click();
  } else {
    await output.locator(".fake").first().click();
  }
  const undo = page.getByTitle("Scrub it again");
  await expect(undo).toContainText(label);
  await ready();
  await expect(output).toContainText(label);
  await expect(output).toContainText(remote);
  const after = await output.textContent();
  assert(after?.split("\n")[1]?.includes(remote));
  await undo.click();
  await ready();
  await expect(output).toHaveText(before);
  assert.equal(await output.textContent(), before);
  await button("Clear text").click();
  return {
    id: row.id,
    relation: row.relation,
    first: row.first,
    control: table ? "table" : "text",
    exposed: true,
    undo: true,
  };
};
const scratch = mkdtempDisposableSync(join(tmpdir(), "leshy-keep-"));
try {
  const app = await _electron.launch({
    args: [resolve("."), "--user-data-dir=" + scratch.path, "--use-mock-keychain"],
    timeout: 60000,
  });
  try {
    const page = await app.firstWindow();
    await page.waitForURL("app://leshy/");
    const controls = [];
    for (const [id, relation] of [
      ["ops01", "last"],
      ["ui02", "compact"],
    ]) {
      const row = rows.find(
        (r) =>
          r.id === id && r.role === "technical" && r.relation === relation && r.first === "local",
      )!;
      for (const table of [false, true]) controls.push(await checkControl(page, row, table));
    }
    console.log(controls);
    const requests = batch.requests.flatMap(({ index, label }) => {
      const { input } = rows[index]!;
      return [
        { input, forget: true },
        { input, forget: false, overrides: { keep: [label] } },
        { input, forget: false },
      ];
    });
    const { results } = await scan({ page, worker, version, memory: async () => [] }, requests);
    assert.equal(requests.length, results.length);
    const expected = batch.requests.flatMap((r) => [r.baseline, r.kept, r.baseline]);
    const differences = [];
    for (const [i, result] of results.entries()) {
      verifyEdits(requests[i]!.input, result);
      if (digest(result) !== expected[i]) differences.push(i);
      if (i % 3 === 2) assert.deepEqual(result, results[i - 2]);
    }
    const report = {
      version,
      controls,
      trials: batch.requests.length,
      differences,
      expected: digest(expected),
      actual: digest(results.map(digest)),
    };
    writeFileSync(join(out, "keep-worker.json"), JSON.stringify(report, null, 2) + "\n", {
      flag: "wx",
    });
    console.log(report.trials, differences.length);
  } finally {
    await app.close();
  }
} finally {
  scratch.remove();
}
