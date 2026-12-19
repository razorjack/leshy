/// <reference types="node" />
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { digest } from "../climb/score.ts";
import { predict, restore, type Prediction } from "../climb/evaluate.ts";
import { nodeRecords, type PrintedRecord } from "./node-records.ts";
import { printedReport } from "./node-score.ts";
import { replayRuntime } from "./semantic-replay.ts";

const engine = async (root: string) => {
  const file = (path: string) => pathToFileURL(resolve(root, "src/core", path)).href;
  const { scrub }: typeof import("../../src/core/engine.ts") = await import(file("engine.ts"));
  const { resolveConfig }: typeof import("../../src/core/config.ts") = await import(
    file("config.ts")
  );
  const config = resolveConfig();
  return (input: string, entries: Prediction[]) =>
    scrub(input, { config, semantic: async () => restore(input, entries) });
};

type Infer = (input: string, index: number) => Promise<Prediction[] | null>;
export const nodeStudy = async (
  rows: PrintedRecord[],
  infer: Infer,
  baseline: string,
  candidate: string,
) => {
  const before = await engine(baseline),
    after = await engine(candidate);
  const report = printedReport();
  const predictions: string[] = [],
    initial: string[] = [],
    final: string[] = [];
  for (const [index, row] of rows.entries()) {
    const entries = await infer(row.input, index);
    if (!entries) throw Error("Inference failed for " + row.id);
    predictions.push(digest(entries));
    const a = await before(row.input, entries);
    const b = await after(row.input, entries);
    const hashes = report.record(row, a, b);
    initial.push(hashes.before);
    final.push(hashes.after);
  }
  return {
    corpus: digest(rows),
    predictions: digest(predictions),
    before: digest(initial),
    after: digest(final),
    groups: report.summary(),
  };
};

if (import.meta.main) {
  const [backend, split, baseline, candidate = ".", ...extra] = process.argv.slice(2);
  if (
    !backend ||
    !["rules", "wasm", "demo-wasm"].includes(backend) ||
    (split !== "development" && split !== "transfer") ||
    !baseline ||
    extra.length
  )
    throw Error("Expected backend, split, baseline and optional candidate");
  const runtime = backend === "rules" ? undefined : await replayRuntime(backend);
  try {
    const study = await nodeStudy(
      nodeRecords(split),
      async (input) => (runtime ? predict(input, runtime.infer) : []),
      baseline,
      candidate,
    );
    console.log(JSON.stringify({ backend, split, ...study }, null, 2));
  } finally {
    await runtime?.release?.();
  }
}
