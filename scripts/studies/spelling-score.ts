import { resolveConfig } from "../../src/core/config.ts";
import { scrub } from "../../src/core/engine.ts";
import type { Case } from "../climb/data.ts";
import { predict, restore, type Prediction } from "../climb/evaluate.ts";
import { digest, report, score } from "../climb/score.ts";
import { loadShipping } from "./shipping.ts";
import { auditControls, spellingPairs } from "./spellings.ts";

const backend = process.argv[2] ?? "";
const suite = process.argv[3] ?? "main";
if (suite !== "main" && suite !== "audit") throw new Error("Choose main or audit");
const infer = await loadShipping(backend);
const config = resolveConfig();
const assess = async (example: Case, predictions: Prediction[]) => {
  const { input } = example;
  const result = await scrub(input, { config, semantic: async () => restore(input, predictions) });
  const summary = report();
  score(summary, example, result);
  if (summary.counts.violations) throw new Error("Broken output in " + example.id);
  return summary.counts;
};

const counters = () => ({
  pairs: 0,
  knownWhole: 0,
  changedWhole: 0,
  replayWhole: 0,
  knownUnsafe: 0,
  changedUnsafe: 0,
  replayUnsafe: 0,
  liveLosses: 0,
  liveRecoveries: 0,
  replayLosses: 0,
  replayRecoveries: 0,
  knownExcess: 0,
  changedExcess: 0,
});
const totals = new Map<string, ReturnType<typeof counters>>();
const hashes = [];
for (const [a, b] of spellingPairs(suite)) {
  const original = await predict(a.input, infer);
  const changed = await predict(b.input, infer);
  if (!original || !changed) throw new Error("Missing predictions in " + a.id);
  const left = await assess(a, original);
  const right = await assess(b, changed);
  const replay = await assess(b, original);
  hashes.push(digest([a, b, original, changed, left, right, replay]));
  for (const key of ["all", a.format, "case-" + a.id.split("/")[1]]) {
    const row = totals.get(key) ?? counters();
    totals.set(key, row);
    row.pairs++;
    row.knownWhole += left.whole;
    row.changedWhole += right.whole;
    row.replayWhole += replay.whole;
    row.knownUnsafe += left.unsafeDocuments;
    row.changedUnsafe += right.unsafeDocuments;
    row.replayUnsafe += replay.unsafeDocuments;
    row.liveLosses += Number(right.whole > left.whole);
    row.liveRecoveries += Number(right.whole < left.whole);
    row.replayLosses += Number(replay.whole > left.whole);
    row.replayRecoveries += Number(replay.whole < left.whole);
    row.knownExcess += left.excess;
    row.changedExcess += right.excess;
  }
  if (hashes.length % 1500 === 0) console.error(backend, hashes.length, "pairs");
}

const assessControls = async () => {
  const summary = report();
  const byLayout = new Map<string, number>();
  const outputs = [];
  for (const row of auditControls()) {
    const result = await scrub(row.input, { config, semantic: infer });
    score(summary, row, result);
    outputs.push(digest(result));
    byLayout.set(
      row.format,
      (byLayout.get(row.format) ?? 0) + Number(result.replacements.length > 0),
    );
  }
  return { counts: summary.counts, alarms: Object.fromEntries(byLayout), outputs: digest(outputs) };
};
const controls = suite === "audit" ? await assessControls() : undefined;
console.log(
  JSON.stringify(
    { backend, hash: digest(hashes), results: Object.fromEntries(totals), controls },
    null,
    2,
  ),
);
