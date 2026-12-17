import { scrub } from "../../src/core/engine.ts";
import type { Span } from "../../src/core/types.ts";
import type { Case } from "./data.ts";
import { report, score, failure, digest } from "./score.ts";
import type { Model } from "./predict.ts";
import { policy } from "./target.ts";
import type { Inference } from "../benchmark/v1/inference.ts";

export type Prediction = Pick<Span, "start" | "end" | "score" | "type" | "detector">;
export type Cache = (Prediction[] | null)[];

export const predict = async (input: string, infer: Inference) => {
  try {
    const spans = await infer(input);
    return spans.map(({ start, end, score, type, detector }) => ({
      start,
      end,
      score,
      type,
      detector,
    }));
  } catch {
    // Adapter failures count as errors, never as rules-only successes.
    return null;
  }
};

export const restore = (input: string, entries: Prediction[]): Span[] =>
  entries.map((entry) => {
    const { start, end, score } = entry;
    if (
      !Number.isInteger(start) ||
      !Number.isInteger(end) ||
      start < 0 ||
      start >= end ||
      end > input.length ||
      !Number.isFinite(score) ||
      score < 0 ||
      score > 1
    )
      throw new Error("Invalid semantic span");
    return { ...entry, text: input.slice(start, end), source: "semantic" };
  });

const check = async (input: string, entries: Prediction[], target: ReturnType<typeof policy>) => {
  const run = () =>
    scrub(input, {
      config: target.config,
      semantic: async () => target.filter(restore(input, entries)),
    });
  const result = await run();
  const repeat = await run();
  return { result, stable: JSON.stringify(result) === JSON.stringify(repeat) };
};

export const evaluate = async (cases: Case[], model: Model, source: Inference | Cache) => {
  const target = policy(model);
  const summary = report();
  const predictions: Cache = [];
  const resolved = new Map<string, { start: number; end: number; type: string }[]>();
  if (Array.isArray(source) && source.length !== cases.length)
    throw new Error("Incomplete prediction cache");
  const start = performance.now();
  for (const [index, example] of cases.entries()) {
    const entries = Array.isArray(source) ? source[index] : await predict(example.input, source);
    if (entries === undefined) throw new Error("Missing prediction");
    predictions.push(entries);
    if (!entries) {
      failure(summary, example);
      continue;
    }
    try {
      const { result, stable } = await check(example.input, entries, target);
      const before = summary.issues.length;
      score(summary, example, result, stable);
      if (before !== summary.issues.length)
        resolved.set(
          example.id,
          result.replacements.map(({ sourceStart, sourceEnd, type }) => ({
            start: sourceStart,
            end: sourceEnd,
            type,
          })),
        );
    } catch {
      failure(summary, example);
    }
  }
  const elapsedMs = Math.round(performance.now() - start);
  const details = () => {
    const indices = new Map(cases.map((example, i) => [example.id, i]));
    return summary.issues.map((issue) => ({
      ...issue,
      predictions: predictions[indices.get(issue.id)!],
      resolved: resolved.get(issue.id),
    }));
  };
  return { summary, predictions, elapsedMs, details };
};

export const replay = (cache: Cache, expected: string) => {
  if (!Array.isArray(cache) || digest(cache) !== expected)
    throw new Error("Cache mismatch. Run a full trial.");
  return cache;
};
