/// <reference types="node" />
import { resolveConfig } from "../../src/core/config.ts";
import { scrub } from "../../src/core/engine.ts";
import type { Case } from "../climb/data.ts";
import { predict, restore, type Prediction } from "../climb/evaluate.ts";
import { digest, report, score } from "../climb/score.ts";
import { validation } from "../race/corpus.ts";
import { suffixes } from "./matched-context.ts";
import { mixedReviewRow, mixedReviewReport } from "./mixed-review.ts";
import { replayRuntime } from "./semantic-replay.ts";
import { transferCases } from "./transfer.ts";

const config = resolveConfig();
type Infer = (input: string, index: number) => Promise<Prediction[] | null>;
const read = async (row: Case, index: number, infer: Infer) => {
  const measure = async (suffix: string, condition: number) => {
    const text = row.input + suffix;
    const entries = await infer(text, index * 2 + condition);
    if (!entries) throw Error("Missing predictions for " + row.id);
    const result = await scrub(text, { config, semantic: async () => restore(text, entries) });
    if (!suffix) {
      const audit = report();
      score(audit, row, result);
      if (audit.counts.violations) throw Error("Invalid original output for " + row.id);
    }
    const mask = new Uint8Array(row.input.length);
    for (const span of result.replacements) mask.fill(1, span.sourceStart, span.sourceEnd);
    return { mask: mask.join(""), entries };
  };
  const initial = await measure("", 0);
  const probe = await measure(suffixes[0]!, 1);
  const raw = new Uint8Array(row.input.length);
  for (const span of initial.entries) raw.fill(1, span.start, span.end);
  return {
    original: initial.mask,
    decoded: raw.join(""),
    confidence: initial.entries.map((e) => e.score),
    suffix: probe.mask,
    predictions: digest([initial.entries, probe.entries]),
  };
};

export const mixedStudy = async (rows: Case[], desktop: Infer, demo: Infer) => {
  const first: ReturnType<typeof mixedReviewRow>[] = [];
  const second: ReturnType<typeof mixedReviewRow>[] = [];
  const decisions: string[] = [];
  for (const [index, row] of rows.entries()) {
    if (row.fragments) throw Error("Expected complete annotations");
    const a = await read(row, index, desktop);
    const b = await read(row, index, demo);
    first.push(mixedReviewRow({ ...a, other: b.original }, row.gold));
    second.push(mixedReviewRow({ ...b, other: a.original }, row.gold));
    decisions.push(digest([a, b]));
  }
  return {
    corpus: digest([rows, suffixes[0]]),
    decisions: digest(decisions),
    desktop: mixedReviewReport(first),
    demo: mixedReviewReport(second),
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
      const study = await mixedStudy(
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
