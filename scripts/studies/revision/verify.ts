import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { ScrubResult } from "../../../src/core/types.ts";
import type { Prediction } from "../../climb/evaluate.ts";
import { digest } from "../../climb/score.ts";
import { verifyEdits } from "../../edition2/application.ts";
import { mask } from "../transfer/incidents.ts";
import { resolveBudget, save } from "../budget-replay.ts";
import { capture } from "./capture.ts";
import { application } from "./public.ts";
import { multisite, revisionSuites } from "./worker-inputs.ts";
import { json } from "./tables.ts";

const [dir, file, out] = process.argv.slice(2);
assert(dir && file && out);
const read = (name: string) => JSON.parse(readFileSync(dir + "/" + name + ".json", "utf8"));
const samples = application(file);
const altered = read("reset") as { data: Prediction[][]; hash: string; corpus: string };
assert.equal(digest(altered.data), altered.hash);
const reports = [],
  components = [];
for (const { name, rows } of revisionSuites()) {
  const worker = read("worker-" + name) as {
    name: string;
    results: ScrubResult[];
    version: string;
    inputs: string;
    outputs: string;
  };
  const { results, ...receipt } = worker;
  assert.equal(worker.name, name);
  assert.equal(worker.inputs, digest(rows.map((r) => r.input)));
  assert.equal(worker.outputs, digest(results));
  assert.equal(results.length, rows.length);
  if (name === "reset") assert.equal(altered.corpus, digest(rows));
  const load = (suite: string) => capture(dir + "/" + suite + ".json", suite);
  const crossed =
    name === "sites"
      ? multisite.flatMap((suite) => load(suite).flatMap((group) => group.slice(4)))
      : name === "public" || name === "reset"
        ? null
        : load(name).flatMap((group) => group.slice(0, 4));
  if (crossed) assert.equal(crossed.length, rows.length);
  const differences = [];
  for (const [index, row] of rows.entries()) {
    const value = results[index]!;
    verifyEdits(row.input, value);
    const p = crossed
      ? crossed[index]!.original
      : name === "reset"
        ? altered.data[index]!
        : samples[index]!.data.original;
    const { result } = await resolveBudget(row, "original", p);
    verifyEdits(row.input, result);
    if (digest(result) !== digest(value)) differences.push(index);
    if (name !== "public") continue;
    const source = samples[index]!.row;
    assert.equal(source.input, row.input);
    for (const mark of source.marks.filter((m) => m.role === "person" && !m.ambiguous)) {
      const text = row.input.slice(mark.start, mark.end);
      const parts = text.split(/\s+/u);
      assert.equal(parts.length, 2);
      const start = mark.end - parts[1]!.length;
      const spans = value.replacements.filter(
        (e) => e.sourceStart < mark.end && e.sourceEnd > mark.start,
      );
      components.push({
        view: source.view,
        index,
        id: mark.id,
        start: mark.start,
        split: start,
        end: mark.end,
        full: mask(row.input, mark, value),
        last: mask(row.input, { start, end: mark.end }, value),
        spans: spans.map((s) => s.sourceStart + "-" + s.sourceEnd).join("|"),
      });
    }
  }
  reports.push({ ...receipt, count: rows.length, differences });
  console.log(name, rows.length, differences.length);
}
save(out, "components", components);
json(out, "worker", reports);
