import { scrub } from "../../src/core/engine.ts";
import type { Case } from "../climb/data.ts";
import { restore } from "../climb/evaluate.ts";
import { digest, failure, report, score, type Summary } from "../climb/score.ts";
import type { Pair } from "./cache.ts";
import type { Model, Pipeline } from "./pipeline.ts";

export interface Result extends Summary {
  outputHash: string;
  calls: Record<Model, number>;
  inferenceMs: number;
  replayMs: number;
}

const scan = async (input: string, pipeline: Pipeline, pair: Pair, used: Set<Model>) =>
  scrub(input, {
    config: pipeline.config,
    semantic: async () =>
      pipeline.select(input, (model) => {
        used.add(model);
        const entries = pair[model].spans;
        if (!entries) throw new Error("Inference failed");
        return restore(input, entries);
      }),
  });

export const evaluate = async (
  cases: Case[],
  rows: Pair[],
  pipeline: Pipeline,
  check: () => void,
) => {
  if (cases.length !== rows.length) throw new Error("Incomplete prediction cache");
  const summary = report();
  const calls = { gliner: 0, nym: 0 };
  const hashes: string[] = [];
  let inferenceMs = 0;
  let replayMs = 0;
  for (const [index, example] of cases.entries()) {
    check();
    const pair = rows[index]!;
    const used = new Set<Model>();
    try {
      const start = performance.now();
      const result = await scan(example.input, pipeline, pair, used);
      replayMs += performance.now() - start;
      const repeat = new Set<Model>();
      const second = await scan(example.input, pipeline, pair, repeat);
      const hash = digest([result, [...used]]);
      score(summary, example, result, hash === digest([second, [...repeat]]));
      hashes.push(hash);
    } catch {
      failure(summary, example);
      hashes.push("error");
    }
    for (const model of used) {
      calls[model]++;
      inferenceMs += pair[model].ms;
    }
  }
  check();
  const { counts, risks, issues } = summary;
  const result: Result = {
    counts,
    risks,
    calls,
    outputHash: digest(hashes),
    inferenceMs: Math.round(inferenceMs),
    replayMs: Math.round(replayMs),
  };
  return { result, issues };
};
