/// <reference types="node" />
import { readFileSync } from "node:fs";
import { resolveConfig } from "../../src/core/config.ts";
import { scrub } from "../../src/core/engine.ts";
import { styles } from "../../src/core/detect/terminal.ts";
import { restore, type Prediction } from "../climb/evaluate.ts";
import { digest } from "../climb/score.ts";
import { desktopCases, desktopOutcome, type DesktopOutcome } from "./desktop-choice.ts";
import { desktopReport, readDesktopPass } from "./desktop-report.ts";
import { pairedBatches } from "./desktop-replay.ts";
import { recoverStyle } from "./style-name.ts";
import { compareMappings } from "./line-mappings.ts";
import { csv } from "./context-report.ts";

const [suite, file] = process.argv.slice(2);
if (!suite || !file) throw Error("Supply suite and paired cache or trace");
const rows = desktopCases(suite);
const config = resolveConfig();
const reference = file.endsWith(".json") ? readDesktopPass(file) : undefined;
const load = () => {
  if (!reference) return Array.from(pairedBatches(file!, rows), (batch) => batch[0]);
  const { trace, traceDigest } = JSON.parse(readFileSync(file!, "utf8")) as {
    trace: Prediction[][];
    traceDigest: string;
  };
  if (
    reference.corpus !== digest(rows) ||
    reference.model !== "gliner-trace" ||
    digest(trace) !== traceDigest
  )
    throw Error("Invalid trace");
  return trace;
};
const predictions = load();
if (predictions.length !== rows.length || predictions.some((p) => !p))
  throw Error("Incomplete predictions");
const base: DesktopOutcome[] = [];
const policies = ["any", "personal", "known"] as const;
const runs = policies.map((mode) => ({
  mode,
  records: [] as DesktopOutcome[],
  touched: 0,
  loss: 0,
  mappings: 0,
  invalid: 0,
  marked: new Set<string>(),
  clean: new Set<string>(),
}));
for (const [i, row] of rows.entries()) {
  const { input } = row;
  const raw = restore(input, predictions[i]!);
  const run = async (spans: typeof raw) => {
    const result = await scrub(input, { config, semantic: async () => spans });
    if (styles(result.output) !== styles(input)) throw Error("Style changed");
    return { result, outcome: desktopOutcome(row, result) };
  };
  const before = await run(raw);
  if (reference && digest(before.outcome) !== digest(reference.records[i]))
    throw Error("Replay failure " + row.id);
  base.push(before.outcome);
  for (const trial of runs) {
    const extra = recoverStyle(input, raw, trial.mode);
    if (extra.length === raw.length) {
      trial.records.push(before.outcome);
      continue;
    }
    trial.touched++;
    const { outcome, result } = await run(extra);
    trial.records.push(outcome);
    if (outcome.violations || outcome.nested) trial.invalid++;
    const compare = compareMappings(before.result.replacements, result.replacements);
    trial.loss += compare.lostCoverage;
    trial.mappings += compare.sameRangeChanged;
    if (outcome.falseAlarms > before.outcome.falseAlarms)
      for (const entry of extra.slice(raw.length)) trial.clean.add(entry.text);
    for (const j of before.outcome.wholeIndexes)
      if (!outcome.wholeIndexes.includes(j)) {
        const m = row.gold[j]!;
        trial.marked.add(input.slice(m.start, m.end));
      }
  }
}
const pass = (model: string, records: DesktopOutcome[]) => ({
  suite,
  model,
  corpus: digest(rows),
  records,
  outputs: digest(records.map((r) => r.output)),
});
const prior = pass("gliner", base);
csv(
  runs.map(({ mode, records, touched, loss, mappings, invalid, marked, clean }) => {
    const next = pass(mode, records);
    const { baseline, candidate, delta } = desktopReport(rows, prior, next);
    return {
      suite,
      mode,
      documents: rows.length,
      touched,
      invalid,
      loss,
      mappings,
      values: marked.size,
      alarms: clean.size,
      wholeBefore: baseline.whole,
      wholeAfter: candidate.whole,
      ...delta,
      before: prior.outputs,
      after: next.outputs,
    };
  }),
);
