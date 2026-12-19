/// <reference types="node" />
import { resolveConfig } from "../../src/core/config.ts";
import { scrub } from "../../src/core/engine.ts";
import { backends, type Backend } from "../benchmark/v1/models.ts";
import { load } from "../benchmark/v1/inference.ts";
import { predict, restore, type Prediction } from "../climb/evaluate.ts";
import { digest } from "../climb/score.ts";
import { contextTargets, suffixes } from "./matched-context.ts";
import { calibratedFloor } from "./matched-study.ts";
import { reviewMixtures, reviewReport, reviewScores, type ReviewRow } from "./review-budget.ts";

const config = resolveConfig();
type Infer = (input: string, index: number, condition: number) => Promise<Prediction[] | null>;

const readMask = (length: number, ranges: { start: number; end: number }[]) => {
  const mask = new Uint8Array(length);
  for (const { start, end } of ranges) mask.fill(1, start, end);
  return mask.join("");
};

// The probe is extra context for inference and resolution. Score changes
// anywhere in the original document, excluding the appended field.
const observe = async (input: string, index: number, floor: number, infer: Infer) => {
  const predictions: string[] = [];
  const measure = async (suffix: string, condition: number) => {
    const text = input + suffix;
    const entries = await infer(text, index, condition);
    if (!entries) throw Error("Inference failure at document " + index);
    predictions.push(digest(entries));
    const spans = entries.filter((entry) => entry.score >= floor);
    const result = await scrub(text, { config, semantic: async () => restore(text, spans) });
    const ranges = result.replacements.map(({ sourceStart, sourceEnd }) => ({
      start: sourceStart,
      end: sourceEnd,
    }));
    return { output: readMask(input.length, ranges), spans };
  };
  const { output, spans } = await measure("", -1);
  const probes: string[] = [];
  for (const [condition, suffix] of suffixes.entries())
    probes.push((await measure(suffix, condition)).output);
  const raw = readMask(input.length, spans);
  const scores = reviewScores(
    raw,
    output,
    spans.map((span) => span.score),
    probes,
  );
  return {
    output,
    scores,
    predictions: digest(predictions),
    decisions: digest([raw, output, probes]),
  };
};

export const reviewStudy = async (model: Backend, infer: Infer) => {
  const targets = contextTargets();
  const floor = calibratedFloor(model);
  const rows: ReviewRow[] = [];
  const predictions: string[] = [],
    decisions: string[] = [];
  for (const [index, target] of targets.entries()) {
    const result = await observe(target.input, index, floor, infer);
    predictions.push(result.predictions);
    decisions.push(result.decisions);
    rows.push({
      scores: result.scores,
      layout: target.layout,
      targetMask: result.output.slice(target.start, target.end),
      technical: target.role === "technical",
    });
  }
  return {
    model,
    floor,
    corpus: digest([targets, suffixes]),
    predictions: digest(predictions),
    decisions: digest(decisions),
    ...reviewReport(rows),
    mixtures: reviewMixtures(rows),
  };
};

if (import.meta.main) {
  const model = process.argv[2] as Backend;
  if (!Object.hasOwn(backends, model) || process.argv.length !== 3)
    throw Error("Expected benchmark adapter");
  const infer = await load(model);
  const study = await reviewStudy(model, (input) => predict(input, infer));
  console.log(JSON.stringify(study, null, 2));
}
