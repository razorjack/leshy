import { resolveConfig } from "../../src/core/config.ts";
import type { Case } from "../climb/data.ts";
import { predict, type Prediction } from "../climb/evaluate.ts";
import { digest } from "../climb/score.ts";
import { pairedChanges } from "./coverage-delta.ts";
import { homonymCases } from "./homonyms.ts";
import { neighborProbes } from "./neighbors.ts";
import { observe, replayRuntime } from "./semantic-replay.ts";
import { transferCases } from "./transfer.ts";

type Frame = {
  row: Case;
  entries: Prediction[];
  original: Awaited<ReturnType<typeof observe>>;
};

// Repeated examples in the same layout contribute one vote. Only synthetic
// negative controls in the source suite can supply values for the experiment.
export const collectAlarms = (source: Frame[]) => {
  const layouts = new Map<string, Set<string>>();
  for (const { row, original } of source) {
    if (row.gold.length || row.fragments) continue;
    for (const { sourceStart, sourceEnd } of original.spans) {
      const phrase = row.input.slice(sourceStart, sourceEnd);
      const formats = layouts.get(phrase) ?? new Set<string>();
      formats.add(row.format);
      layouts.set(phrase, formats);
    }
  }
  return (minimum: number) =>
    [...layouts.keys()].filter((phrase) => layouts.get(phrase)!.size >= minimum).sort();
};

const evaluate = async (frames: Frame[], select: ReturnType<typeof collectAlarms>) => {
  const results = [];
  for (const minimum of [1, 4, 8, 12, 16]) {
    const keep = select(minimum);
    const config = resolveConfig({}, { keep });
    const changes = pairedChanges();
    const outputs = [];
    for (const { row, entries, original } of frames) {
      const result = await observe(row, entries, config);
      changes.record(row, original, result);
      outputs.push(result.output);
    }
    results.push({
      minimum,
      values: keep.length,
      dictionary: digest(keep),
      ...changes.counts,
      outputs: digest(outputs),
    });
  }
  return {
    documents: frames.length,
    corpus: digest(frames.map(({ row }) => row)),
    predictions: digest(frames.map(({ entries }) => digest(entries))),
    baseline: digest(frames.map(({ original }) => original.output)),
    results,
  };
};

export const frequentAlarms = async (
  infer: (suite: string, input: string, index: number) => Promise<Prediction[] | null>,
) => {
  const prepare = async (suite: string, rows: Case[]) => {
    const frames: Frame[] = [];
    for (const [index, row] of rows.entries()) {
      const entries = await infer(suite, row.input, index);
      if (!entries) throw new Error("Missing inference");
      frames.push({ row, entries, original: await observe(row, entries) });
    }
    return frames;
  };
  const training = await prepare("neighbors", neighborProbes());
  const select = collectAlarms(training);
  const study = [{ suite: "neighbors", ...(await evaluate(training, select)) }];
  const others = [
    ["transfer", transferCases],
    ["homonyms", () => homonymCases("explore")],
    ["homonyms-confirm", () => homonymCases("confirm")],
  ] as const;
  for (const [suite, generate] of others) {
    const frames = await prepare(suite, generate());
    study.push({ suite, ...(await evaluate(frames, select)) });
  }
  return study;
};

if (import.meta.main) {
  const [backend, ...extra] = process.argv.slice(2);
  if (!backend || extra.length) throw new Error("Expected one backend");
  const { infer, release } = await replayRuntime(backend);
  try {
    const results = await frequentAlarms((_, input) => predict(input, infer));
    console.log(JSON.stringify({ backend, results }, null, 2));
  } finally {
    await release?.();
  }
}
