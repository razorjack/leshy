import assert from "node:assert/strict";
import { mkdtempDisposableSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { _electron, expect, type Page } from "@playwright/test";
import { digest } from "../scripts/climb/score.ts";
import { inputs, verifyEdits } from "../scripts/edition2/application.ts";
import { resolveBudget } from "../scripts/studies/budget-replay.ts";
import type { BudgetPredictions } from "../scripts/studies/budget-capture.ts";
import { scan } from "./edition2-scan.ts";

const [file, out, mode] = process.argv.slice(2);
assert(file && out && (mode === "worker" || mode === "controls"));
const all = inputs().panel.flatMap(({ view, rows }) =>
  rows.map((r, i) => ({ ...r, id: view + "/" + i, view })),
);
const batch = JSON.parse(readFileSync(file, "utf8")) as {
  corpus: string;
  hash: string;
  data: BudgetPredictions[];
};
assert.equal(batch.corpus, digest(all));
assert.equal(batch.hash, digest(batch.data));
const [header, ...lines] = readFileSync(join(out, "review-public.csv"), "utf8")
  .trimEnd()
  .split("\n");
const keys = header!.split(",");
interface Action {
  input: string;
  ordinal: number;
  label: string;
  index: number;
  start: number;
  before: string;
  after: string;
  detector: string;
}
const actions: Action[] = [];
for (const line of lines) {
  const values = line.split(",");
  assert.equal(values.length, keys.length);
  const fields = Object.fromEntries(keys.map((key, i) => [key, values[i]!]));
  const { before, after } = fields;
  assert(before && after);
  if (mode === "controls" && before !== after) continue;
  const index = Number(fields.index),
    start = Number(fields.start);
  const { input } = all[index]!;
  const { result } = await resolveBudget({ input }, "original", batch.data[index]!.original);
  assert.equal(digest(result), before);
  const ordinal = result.replacements.findIndex((e) => e.sourceStart === start);
  assert(ordinal >= 0);
  const edit = result.replacements[ordinal]!;
  const label = input.slice(start, edit.sourceEnd);
  actions.push({ input, ordinal, label, index, start, before, after, detector: edit.detector });
}
const controls = async (page: Page, action: Action) => {
  const { input, ordinal, label, index, start, detector } = action;
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const output = page.locator("section:has-text('Scrubbed') .whitespace-pre-wrap");
  const ready = async () => {
    await expect(output).toBeVisible({ timeout: 60000 });
    await expect(page.getByRole("alert")).toHaveCount(0);
    return output.textContent();
  };
  await page.locator("textarea").fill(input);
  const before = await ready();
  assert(before);
  const results = [];
  for (const control of ["text", "table"]) {
    if (control === "text") await output.locator(".fake").nth(ordinal).click();
    else {
      await button("Table").click();
      const entry = page
        .locator("tbody tr")
        .filter({ has: page.getByText(label, { exact: true }) });
      await entry.first().getByRole("button", { name: "Keep", exact: true }).click();
      await button("Text").click();
    }
    const undo = page.getByTitle("Scrub it again");
    await expect(undo).toBeVisible();
    assert.equal(await undo.locator("span").first().textContent(), label);
    const after = await ready();
    await undo.click();
    await expect(undo).toHaveCount(0);
    assert.equal(await ready(), before);
    results.push({ index, start, detector, control, unchanged: after === before });
  }
  await button("Clear text").click();
  return results;
};
const workerRun = async (page: Page) => {
  const files = readdirSync("dist/assets").filter((f) => /^detect\.worker-.*\.js$/.test(f));
  assert.equal(files.length, 1);
  const worker = "assets/" + files[0]!;
  const expected = actions.flatMap((a) => [a.before, a.after, a.before]);
  const actual: string[] = [];
  const differences = [];
  for (const [j, { view }] of inputs().panel.entries()) {
    const section = actions.filter((a) => all[a.index]!.view === view);
    const requests = section.flatMap(({ input, label }, i) => [
      { input, forget: input !== section[i - 1]?.input },
      { input, forget: false, overrides: { keep: [label] } },
      { input, forget: false },
    ]);
    const { results } = await scan({ page, worker, version, memory: async () => [] }, requests);
    assert.equal(results.length, requests.length);
    for (const [i, result] of results.entries()) {
      verifyEdits(requests[i]!.input, result);
      const hash = digest(result);
      if (hash !== expected[actual.length]) differences.push(actual.length);
      actual.push(hash);
      if (i % 3 === 2) assert.deepEqual(result, results[i - 2]);
    }
    console.log(j, view, section.length, differences.length);
  }
  assert.equal(actual.length, expected.length);
  return {
    version,
    requests: actions.length,
    differences,
    expected: digest(expected),
    actual: digest(actual),
  };
};
const version = JSON.parse(readFileSync("package.json", "utf8")).version;
const scratch = mkdtempDisposableSync(join(tmpdir(), "leshy-review-"));
try {
  const app = await _electron.launch({
    args: [resolve("."), "--user-data-dir=" + scratch.path, "--use-mock-keychain"],
    timeout: 60000,
  });
  try {
    const page = await app.firstWindow();
    await page.waitForURL("app://leshy/");
    const report =
      mode === "worker"
        ? await workerRun(page)
        : { version, controls: [] as Awaited<ReturnType<typeof controls>> };
    if ("controls" in report)
      for (const action of actions) {
        console.log(action.index, action.start, JSON.stringify(action.label), action.detector);
        report.controls.push(...(await controls(page, action)));
      }
    writeFileSync(join(out, "review-" + mode + ".json"), JSON.stringify(report, null, 2) + "\n", {
      flag: "wx",
    });
  } finally {
    await app.close();
  }
} finally {
  scratch.remove();
}
