/// <reference types="node" />
import { resolveConfig } from "../../src/core/config.ts";
import { scrub } from "../../src/core/engine.ts";
import type { Case } from "../climb/data.ts";
import { predict, restore, type Prediction } from "../climb/evaluate.ts";
import { digest, report, score } from "../climb/score.ts";
import { validation } from "../race/corpus.ts";
import { addedLines, appendRow, fixedPrefix, type AppendMasks } from "./append-review.ts";
import { reviewRankings } from "./mixed-review.ts";
import { replayRuntime } from "./semantic-replay.ts";
import { transferCases } from "./transfer.ts";

const config = resolveConfig();
type Infer = (input: string, index: number) => Promise<Prediction[] | null>;

const measure = async (row: Case, input: string, infer: Infer, index: number) => {
  const entries = await infer(input, index);
  if (!entries) throw Error("Missing predictions for " + row.id);
  const result = await scrub(input, { config, semantic: async () => restore(input, entries) });
  const audit = report();
  score(audit, { ...row, input }, result);
  if (audit.counts.violations) throw Error("Invalid output for " + row.id);
  const decoded = new Uint8Array(input.length);
  const resolved = new Uint8Array(input.length);
  for (const span of entries) decoded.fill(1, span.start, span.end);
  for (const span of result.replacements) resolved.fill(1, span.sourceStart, span.sourceEnd);
  return { original: resolved.join(""), decoded: decoded.join(""), predictions: digest(entries) };
};

const conditions = (base: AppendMasks, email: AppendMasks, label: AppendMasks) => ({
  base,
  email,
  label,
  fixedEmail: fixedPrefix(base, email),
  fixedLabel: fixedPrefix(base, label),
});
type Rankings = Map<string, ReturnType<typeof appendRow>[]>;

const collect = (groups: Rankings, masks: AppendMasks[], row: Case) => {
  const base = masks[0]!;
  for (const [condition, observation] of Object.entries(conditions(base, masks[1]!, masks[2]!))) {
    const entries = groups.get(condition) ?? [];
    entries.push(appendRow(base.original, observation, row.gold));
    groups.set(condition, entries);
  }
};

const summary = (groups: Rankings) =>
  Object.fromEntries([...groups].map(([key, rows]) => [key, reviewRankings(rows)]));

export const appendStudy = async (rows: Case[], desktop: Infer, demo: Infer) => {
  const first: Rankings = new Map();
  const second: Rankings = new Map();
  const decisions: string[] = [];
  for (const [index, row] of rows.entries()) {
    if (row.fragments) throw Error("Expected complete annotations");
    const left: AppendMasks[] = [];
    const right: AppendMasks[] = [];
    for (const [arm, suffix] of ["", ...addedLines].entries()) {
      const input = row.input + suffix;
      const a = await measure(row, input, desktop, index * 3 + arm);
      const b = await measure(row, input, demo, index * 3 + arm);
      left.push({ ...a, other: b.original });
      right.push({ ...b, other: a.original });
      decisions.push(digest([a, b]));
    }
    collect(first, left, row);
    collect(second, right, row);
  }
  return {
    corpus: digest([rows, addedLines]),
    decisions: digest(decisions),
    desktop: summary(first),
    demo: summary(second),
  };
};

if (import.meta.main) {
  const [suite, ...extra] = process.argv.slice(2);
  if ((suite !== "validation" && suite !== "transfer") || extra.length)
    throw Error("Expected validation or transfer");
  const rows = suite === "validation" ? validation() : transferCases();
  const desktop = await replayRuntime("wasm");
  try {
    const demo = await replayRuntime("demo-wasm");
    try {
      const study = await appendStudy(
        rows,
        (input) => predict(input, desktop.infer),
        (input) => predict(input, demo.infer),
      );
      console.log(JSON.stringify({ suite, ...study }, null, 2));
    } finally {
      await demo.release?.();
    }
  } finally {
    await desktop.release?.();
  }
}
