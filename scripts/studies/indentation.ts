import { scrub } from "../../src/core/engine.ts";
import { resolveConfig } from "../../src/core/config.ts";
import { fieldsFor, render } from "../benchmark/corpus.ts";
import type { Case } from "../climb/data.ts";
import { predict, restore, type Prediction } from "../climb/evaluate.ts";
import { digest, report, score, type Report } from "../climb/score.ts";
import { loadShipping } from "./shipping.ts";

const cases = (): Case[] => {
  const examples = [];
  let seed = 750000;
  for (const locale of ["en", "pl", "de"] as const) {
    for (let index = 0; index < 512; index++) {
      const fields = fieldsFor(locale, seed++);
      const person = ["{name}", "{upper}", "{spaced}", "{name}"][index % 4]!;
      const calls = [
        'dispatch.notify("' + person + '", "{org}")',
        "RouteConflict(" + seed + ', "{org}", "' + person + '")',
        'CheckFailed("' + person + '", ' + seed + ', "{org}")',
      ];
      const values = render(calls[index % calls.length]!, fields);
      examples.push({ id: String(seed), format: "call", ...values });
    }
  }
  for (const method of ["retry", "readConfig", "InvalidState", "state.move"]) {
    for (const value of [
      "Access Denied",
      "NOT_FOUND",
      "Save Draft",
      "Ready",
      "File System",
      "Network Error",
      "Local Cache",
      "Read Only",
    ]) {
      const input = method + '("' + value + '", 42)';
      examples.push({ id: String(seed++ + 1), format: "control", input, gold: [] });
    }
  }
  return examples;
};

const indent = (example: Case) => ({
  ...example,
  input: " " + example.input,
  gold: example.gold.map(({ start, end, type }) => ({ start: start + 1, end: end + 1, type })),
});

const move = (rows: Prediction[]) =>
  rows.map((row) => ({ ...row, start: row.start + 1, end: row.end + 1 }));

const config = resolveConfig();
const evaluate = async (target: Report, example: Case, predictions: Prediction[]) => {
  const { input } = example;
  const result = await scrub(input, {
    config,
    semantic: async () => restore(input, predictions),
  });
  const first = target.issues.length;
  score(target, example, result);
  const issues = target.issues.slice(first);
  return new Set(issues.filter((issue) => issue.kind === "whole").map((issue) => issue.index));
};

const transitions = () => ({ recovered: 0, newlyExposed: 0 });
const compare = (counts: ReturnType<typeof transitions>, left: Set<number>, right: Set<number>) => {
  for (const index of left) if (!right.has(index)) counts.recovered++;
  for (const index of right) if (!left.has(index)) counts.newlyExposed++;
};

const backend = process.argv[2] ?? "";
const infer = await loadShipping(backend);
const examples = cases();
const plain = report(),
  indented = report(),
  replay = report();
const liveChanges = transitions(),
  replayChanges = transitions();
const hashes = [];
let predictionChanges = 0;
for (const example of examples) {
  const other = indent(example);
  const left = await predict(example.input, infer);
  const right = await predict(other.input, infer);
  if (!left || !right) throw new Error("Incomplete prediction pair");
  const shifted = move(left);
  if (digest(shifted) !== digest(right)) predictionChanges++;
  hashes.push(digest([left, right]));
  const before = await evaluate(plain, example, left);
  compare(liveChanges, before, await evaluate(indented, other, right));
  // Change the parser input while holding every model decision fixed.
  compare(replayChanges, before, await evaluate(replay, other, shifted));
}
console.log(
  JSON.stringify(
    {
      backend,
      corpus: digest(examples),
      predictions: digest(hashes),
      predictionChanges,
      plain: plain.counts,
      indented: indented.counts,
      replay: replay.counts,
      liveChanges,
      replayChanges,
    },
    null,
    2,
  ),
);
