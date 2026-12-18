import { readFileSync } from "node:fs";
import { Tokenizer } from "@huggingface/tokenizers";
import { resolveConfig } from "../../src/core/config.ts";
import { scrub } from "../../src/core/engine.ts";
import { newmeanTokens } from "../../src/core/detect/semantic/classifier.ts";
import { WordSplitter } from "../../src/core/detect/semantic/gliner/processor.ts";
import { directory } from "../benchmark/v1/models.ts";
import type { Case } from "../climb/data.ts";
import { predict, restore, type Prediction } from "../climb/evaluate.ts";
import { digest, report, score, type Counts } from "../climb/score.ts";
import { repeatedPairs, rowCount, transfer, union } from "./repeated-rows.ts";
import { loadShipping } from "./shipping.ts";

const backend = process.argv[2] ?? "";
if (!["desktop", "demo"].includes(backend)) throw new Error("Choose desktop or demo");
const rounds = Number(process.argv[3] ?? 1536);
if (!Number.isInteger(rounds) || rounds < 1 || rounds > 1536)
  throw new RangeError("Invalid sample count");
const config = resolveConfig();
const infer = await loadShipping(backend);
const tokens = () => {
  if (backend === "desktop") {
    const splitter = new WordSplitter();
    return (input: string) => Array.from(splitter.split(input));
  }
  const read = (name: string) =>
    JSON.parse(readFileSync(directory("pii-small") + "/" + name + ".json", "utf8"));
  const tokenizer = new Tokenizer(read("tokenizer"), read("tokenizer_config"));
  return (input: string) => newmeanTokens(input, tokenizer);
};
const tokenize = tokens();

const predictBoth = async ({ input }: Case) => {
  // Hide row boundaries from condense alone. Verify that every token
  // and its positions survive. Resolution always sees the original log.
  const flat = input.replaceAll("\n", " ");
  if (digest(tokenize(input)) !== digest(tokenize(flat))) throw new Error("Different model inputs");
  const compact = await predict(input, infer);
  const full = await predict(flat, infer);
  if (!compact || !full) throw new Error("Incomplete prediction pair");
  return { compact, full };
};

const scoreDocument = async (example: Case, predictions: Prediction[]) => {
  const { input } = example;
  const result = await scrub(input, { config, semantic: async () => restore(input, predictions) });
  const summary = report();
  score(summary, example, result);
  if (summary.counts.violations) throw new Error("Integrity failure");
  const whole = summary.issues
    .filter((issue) => issue.kind === "whole")
    .map((issue) => issue.index);
  return { counts: summary.counts, whole: new Set(whole), hash: digest(result) };
};

type Outcome = Awaited<ReturnType<typeof scoreDocument>>;
const group = () => ({
  shortFirst: report().counts,
  longFirst: report().counts,
  changedMiddle: 0,
  newlyExposedMiddle: 0,
  recoveredMiddle: 0,
  worseThanFull: 0,
  betterThanFull: 0,
  unsafeOnlyHere: 0,
  unsafeOnlyFull: 0,
  alarmOnlyHere: 0,
  alarmOnlyFull: 0,
});
const results = new Map<string, ReturnType<typeof group>>();
const record = (key: string, pair: Outcome[], full: Outcome[]) => {
  const totals = results.get(key) ?? group();
  results.set(key, totals);
  const [short, long] = pair;
  let changed = false;
  for (let index = 1; index < rowCount - 1; index++) {
    if (short!.whole.has(index) === long!.whole.has(index)) continue;
    changed = true;
    if (short!.whole.has(index)) totals.recoveredMiddle++;
    else totals.newlyExposedMiddle++;
  }
  if (changed) totals.changedMiddle++;
  for (const [index, { counts }] of pair.entries()) {
    const output = index === 0 ? totals.shortFirst : totals.longFirst;
    for (const field of Object.keys(output) as (keyof Counts)[]) output[field] += counts[field];
    const other = full[index]!.counts;
    if (counts.whole > other.whole) totals.worseThanFull++;
    if (counts.whole < other.whole) totals.betterThanFull++;
    if (counts.unsafeDocuments > other.unsafeDocuments) totals.unsafeOnlyHere++;
    if (counts.unsafeDocuments < other.unsafeDocuments) totals.unsafeOnlyFull++;
    if (counts.falseAlarms > other.falseAlarms) totals.alarmOnlyHere++;
    if (counts.falseAlarms < other.falseAlarms) totals.alarmOnlyFull++;
  }
};

const hashes = [];
for (const [a, b] of repeatedPairs(rounds)) {
  const first = await predictBoth(a);
  const last = await predictBoth(b);
  const full = [await scoreDocument(a, first.full), await scoreDocument(b, last.full)];
  const compact = [await scoreDocument(a, first.compact), await scoreDocument(b, last.compact)];
  const combined = [
    await scoreDocument(a, union(first.compact, transfer(b.input, a.input, last.compact))),
    await scoreDocument(b, union(last.compact, transfer(a.input, b.input, first.compact))),
  ];
  for (const [mode, observations] of Object.entries({ full, compact, combined })) {
    record(a.format + "-" + mode, observations, full);
    record("all-" + mode, observations, full);
  }
  hashes.push(
    digest([
      a,
      b,
      first,
      last,
      ...[...full, ...compact, ...combined].map((outcome) => outcome.hash),
    ]),
  );
  if (hashes.length % 250 === 0) console.error(backend, hashes.length, "pairs");
}
console.log(
  JSON.stringify(
    { backend, rounds, hash: digest(hashes), results: Object.fromEntries(results) },
    null,
    2,
  ),
);
