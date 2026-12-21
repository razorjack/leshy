import { readFileSync } from "node:fs";
import { resolveConfig } from "../../src/core/config.ts";
import { scrub } from "../../src/core/engine.ts";
import type { Example } from "../benchmark/corpus.ts";
import { report, record } from "../benchmark/score.ts";
import { load } from "../benchmark/v1/inference.ts";
import { debugCorpus } from "../benchmark/v1/debug.ts";
import { digest } from "../climb/score.ts";
import { verifyWeights } from "../climb/identity.ts";
import { collect, loadModels, type Pair, type Sources } from "../race/cache.ts";
import type { Case } from "../climb/data.ts";
import type { Adapter, Suite, Task } from "./plan.ts";

export const examples = (suite: Suite) => {
  const cases = debugCorpus();
  if (suite === "pilot") return cases.filter((_, i) => i % 200 < 80);
  if (suite === "screen") return cases.filter((_, i) => i % 200 < 20);
  if (suite !== "regression") throw Error("Use race prepare for campaign data");
  return cases;
};

const floorFor = (id: Adapter) => {
  const rows = readFileSync("docs/evaluation/v1/runtime.csv", "utf8").trim().split("\n");
  const floor = Number(rows.find((r) => r.startsWith(id + ","))?.split(",")[1]);
  if (!(floor >= 0 && floor <= 1)) throw Error("Missing edition 1 cutoff for " + id);
  return floor;
};

// Use the archived cutoffs so any difference is visible without recalibrating.
const screen = async (id: Adapter, cases: Example[], threads: number) => {
  await verifyWeights(id);
  const floor = floorFor(id);
  const infer = await load(id, threads);
  const config = resolveConfig();
  const alone = report(),
    pipeline = report();
  const ranges = [],
    outputs = [],
    scores = [],
    durations = [];
  for (const row of cases) {
    const start = performance.now();
    const spans = (await infer(row.input)).filter((span) => span.score >= floor);
    const result = await scrub(row.input, { config, semantic: async () => spans });
    durations.push(performance.now() - start);
    const final = result.replacements.map(({ sourceStart: start, sourceEnd: end, type }) => ({
      start,
      end,
      type,
    }));
    record(alone, row, spans);
    record(pipeline, row, final);
    scores.push(digest(spans.map((s) => s.score)));
    ranges.push(digest(spans.map((s) => [s.start, s.end, s.type])));
    outputs.push(digest(result));
  }
  return {
    id,
    floor,
    alone: alone.overall,
    pipeline: pipeline.overall,
    scores: digest(scores),
    ranges: digest(ranges),
    outputs: digest(outputs),
    durations,
  };
};

export type Result = { pairs: Pair[] } | { screen: Awaited<ReturnType<typeof screen>> };
export interface Request {
  task: Task;
  rows: Case[];
  threads: number;
}
export const compute = () => {
  let sources: Sources | undefined;
  return async ({ task, rows, threads }: Request): Promise<Result> => {
    if (task.model !== "pair")
      return { screen: await screen(task.model, rows as Example[], threads) };
    sources ??= await loadModels(threads);
    const pairs = await collect(rows, sources, () => {});
    if (pairs.some((row) => !row.gliner.spans || !row.nym.spans))
      throw Error("Worker inference failed");
    return { pairs };
  };
};

export const pairsFrom = (results: Result[], size: number) => {
  const pairs = results.flatMap((r) => {
    if (!("pairs" in r)) throw Error("Expected paired predictions");
    return r.pairs;
  });
  if (pairs.length !== size) throw Error("Incomplete prediction cache");
  return pairs;
};
