/// <reference types="node" />
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { digest } from "../climb/score.ts";
import { predict, restore, type Prediction } from "../climb/evaluate.ts";
import { ownerRows, type OwnerRow } from "./record-owners.ts";
import { ownerReport } from "./owner-score.ts";
import { replayRuntime } from "./semantic-replay.ts";

const engine = async (root: string) => {
  const file = (path: string) => pathToFileURL(resolve(root, "src/core", path)).href;
  const { scrub }: typeof import("../../src/core/engine.ts") = await import(file("engine.ts"));
  const { resolveConfig }: typeof import("../../src/core/config.ts") = await import(
    file("config.ts")
  );
  const configs = [resolveConfig(), resolveConfig({}, { salt: "tickets-second-synthetic-salt" })];
  return async (input: string, entries: Prediction[], index: number) => {
    const result = await scrub(input, {
      config: configs[index]!,
      semantic: async () => restore(input, entries),
    });
    return { edits: result.replacements, output: digest(result) };
  };
};

type Infer = (input: string, index: number) => Promise<Prediction[] | null>;
export const ownerStudy = async (
  rows: OwnerRow[],
  infer: Infer,
  baseline: string,
  candidate: string,
) => {
  const before = await engine(baseline),
    after = await engine(candidate);
  const reports = [ownerReport(), ownerReport()];
  const predictions: string[] = [],
    outputs: string[] = [];
  const measure = async (row: OwnerRow) => {
    const entries = await infer(row.input, predictions.length);
    if (!entries) throw Error("Missing inference " + row.id);
    predictions.push(digest(entries));
    const results = [];
    for (const salt of reports.keys()) {
      const a = await before(row.input, entries, salt),
        b = await after(row.input, entries, salt);
      results.push({ row, before: a, after: b });
      outputs.push(digest([a.output, b.output]));
    }
    return results;
  };
  for (let i = 0; i < rows.length; i += 2) {
    const left = await measure(rows[i]!),
      right = await measure(rows[i + 1]!);
    for (const [index, report] of reports.entries()) report.record(left[index]!, right[index]!);
  }
  return {
    corpus: digest(rows),
    predictions: digest(predictions),
    outputs: digest(outputs),
    salts: reports.map((report) => report.groups),
  };
};

if (import.meta.main) {
  const [backend, baseline, candidate = ".", ...extra] = process.argv.slice(2);
  if (!backend || !baseline || extra.length || !["rules", "wasm", "demo-wasm"].includes(backend))
    throw Error("Expected backend, baseline and optional candidate");
  const runtime = backend === "rules" ? undefined : await replayRuntime(backend);
  try {
    const study = await ownerStudy(
      ownerRows(),
      async (input) => (runtime ? predict(input, runtime.infer) : []),
      baseline,
      candidate,
    );
    console.log(JSON.stringify({ backend, ...study }, null, 2));
  } finally {
    await runtime?.release?.();
  }
}
