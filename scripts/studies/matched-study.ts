/// <reference types="node" />
import { readFileSync } from "node:fs";
import { resolveConfig } from "../../src/core/config.ts";
import { scrub } from "../../src/core/engine.ts";
import { backends, type Backend } from "../benchmark/v1/models.ts";
import { load } from "../benchmark/v1/inference.ts";
import { predict, restore, type Prediction } from "../climb/evaluate.ts";
import { digest } from "../climb/score.ts";
import { contextTargets, suffixes, type ContextTarget } from "./matched-context.ts";
import { matchedMetrics, type Decision } from "./matched-metrics.ts";
import { verifyLengths } from "./matched-tokens.ts";

const defaults = resolveConfig();

export const calibratedFloor = (id: Backend) => {
  const table = readFileSync("docs/evaluation/v1/runtime.csv", "utf8");
  const line = table.split("\n").find((row) => row.startsWith(id + ","));
  const floor = Number(line?.split(",")[1]);
  if (!Number.isFinite(floor) || floor < 0 || floor > 1) throw new Error("Missing calibration");
  return floor;
};

export const targetMask = (target: ContextTarget, spans: { start: number; end: number }[]) => {
  const mask = new Uint8Array(target.end - target.start);
  for (const span of spans) {
    const from = Math.max(span.start, target.start);
    const to = Math.min(span.end, target.end);
    if (from < to) mask.fill(1, from - target.start, to - target.start);
  }
  return mask.join("");
};

export const resolvedMask = async (
  target: ContextTarget,
  input: string,
  entries: Prediction[],
  config = defaults,
) => {
  const result = await scrub(input, {
    config,
    semantic: async () => restore(input, entries),
  });
  return targetMask(
    target,
    result.replacements.map(({ sourceStart, sourceEnd }) => ({
      start: sourceStart,
      end: sourceEnd,
    })),
  );
};

type Infer = (input: string, index: number) => Promise<Prediction[] | null>;

type Observer = (
  target: ContextTarget,
  rows: Decision[],
  predictions: Prediction[][],
) => Promise<void>;

export const matchedStudy = async (
  targets: ContextTarget[],
  floor: number,
  infer: Infer,
  observe?: Observer,
) => {
  const groups = new Map<string, ReturnType<typeof matchedMetrics>>();
  const predictions: string[] = [],
    decisions: string[] = [];
  const conditions = [...suffixes, suffixes[0]!];
  let repeats = 0;
  for (const target of targets) {
    const rows: Decision[] = [];
    let fixed: Prediction[] | undefined;
    const hashes = [];
    const decoded: Prediction[][] = [];
    for (const suffix of conditions) {
      const input = target.input + suffix;
      const entries = await infer(input, predictions.length);
      if (!entries) throw new Error("Failed inference " + target.id);
      const hash = digest(entries);
      predictions.push(hash);
      hashes.push(hash);
      const spans = entries.filter((span) => span.score >= floor);
      if (observe) decoded.push(spans);
      fixed ??= spans;
      const scores = spans
        .filter((span) => span.end > target.start && span.start < target.end)
        .map((span) => span.score);
      const pipeline = await resolvedMask(target, input, spans);
      rows.push({
        model: targetMask(target, spans),
        confidence: scores.length ? Math.max(...scores) : undefined,
        pipeline,
        fixed: fixed === spans ? pipeline : await resolvedMask(target, input, fixed),
      });
    }
    if (hashes[0] !== hashes.at(-1)) repeats++;
    decisions.push(digest(rows));
    await observe?.(target, rows.slice(0, -1), decoded.slice(0, -1));
    for (const group of ["all", "role/" + target.role, "layout/" + target.layout]) {
      const metrics = groups.get(group) ?? matchedMetrics();
      metrics.add(target, rows);
      groups.set(group, metrics);
    }
  }
  return {
    floor,
    corpus: digest([targets, conditions]),
    predictions: digest(predictions),
    decisions: digest(decisions),
    repeatedPredictionsChanged: repeats,
    groups: Object.fromEntries(Array.from(groups, ([name, metrics]) => [name, metrics.summary()])),
  };
};

if (import.meta.main) {
  const model = process.argv[2] as Backend;
  if (!Object.hasOwn(backends, model)) throw new Error("Expected a benchmark model");
  const tokens = verifyLengths(model);
  const infer = await load(model);
  const study = await matchedStudy(contextTargets(), calibratedFloor(model), (input) =>
    predict(input, infer),
  );
  console.log(JSON.stringify({ model, ...tokens, ...study }, null, 2));
}
