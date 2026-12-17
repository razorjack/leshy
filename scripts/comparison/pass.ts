import { writeFileSync } from "node:fs";
import userConfig from "../../leshy.config.ts";
import { resolveConfig } from "../../src/core/config.ts";
import { scrub, type EngineContext } from "../../src/core/engine.ts";
import { detectSemantic } from "../../src/core/detect/semantic/detect.ts";
import type { ScrubResult } from "../../src/core/types.ts";
import { loadGlinerNode } from "../spike/gliner-node.ts";
import { verifyWeights } from "../climb/identity.ts";
import { predictor } from "../climb/predict.ts";
import { policy } from "../climb/target.ts";
import { digest, report, score } from "../climb/score.ts";
import { comparisonCases } from "./corpus.ts";

export type Pipeline = "desktop" | "nym" | "context";
export interface Row {
  id: string;
  defect: string;
  whole: number[];
  fragments: number[];
  identifying: number;
  excess: number;
  inexact: number;
  uncovered: number;
  alarm: boolean;
}
export interface Pass {
  pipeline: Pipeline;
  corpus: string;
  rows: Row[];
  outputDigest: string;
  times: number[];
  loadMs: number;
  peakKiB: number;
}

const load = async (pipeline: Pipeline): Promise<EngineContext> => {
  if (pipeline === "nym") {
    const { config, filter } = policy("nym-small");
    const infer = await predictor("nym-small");
    return { config, semantic: async (input) => filter(await infer(input)) };
  }
  const config = resolveConfig(userConfig);
  if (config.semantic.model !== "gliner-x-small") throw new Error("Desktop model changed");
  const gliner = await loadGlinerNode(config.semantic.model);
  if (pipeline === "context") {
    // Transfer only record and speaker rules and the person key predicate.
    // Preserve the shipped model labels, thresholds and lone-span cutoffs.
    const overrides = policy("nym-small").config.detectors;
    config.detectors = config.detectors.map((detector) => {
      const candidate = overrides.find((d) => d.id === detector.id)!;
      if (detector.id === "person") return { ...detector, accepts: candidate.accepts };
      return detector.kind === "custom" ? candidate : detector;
    });
    config.detectors.push(overrides.find((d) => d.id === "record-person")!);
  }
  return {
    config,
    semantic: (input) => detectSemantic(input, config.detectors, gliner, config.semantic.threshold),
  };
};

const defectFor = (
  format: string,
  result: ScrubResult | undefined,
  summary: ReturnType<typeof report>,
) => {
  if (!result) return "error";
  if (summary.counts.violations) return summary.issues[0]!.kind;
  if (format === "event") {
    try {
      const outer = JSON.parse(result.output);
      if (typeof outer.raw !== "string") return "nested";
      JSON.parse(outer.raw);
    } catch {
      return "nested";
    }
  }
  return "";
};

const run = async (pipeline: Pipeline) => {
  const cases = comparisonCases();
  const corpus = digest(cases);
  if (corpus !== "673d40ef600bb2ab9a51abe69f66ebdf1dd536af83650e3879b9b96ba9aa4a41")
    throw new Error("Corpus changed");
  await verifyWeights(pipeline === "nym" ? "nym-small" : "gliner-x-small");
  const start = performance.now();
  const context = await load(pipeline);
  const loadMs = performance.now() - start;
  for (let i = 0; i < 3; i++)
    await scrub("Preview " + i + " for Imogen Wells, Prior Freight", context);
  const rows: Row[] = [];
  const times: number[] = [];
  const hashes: string[] = [];
  for (const example of cases) {
    const before = performance.now();
    const result = await scrub(example.input, context).catch(() => undefined);
    times.push(performance.now() - before);
    hashes.push(digest(result ?? null));
    const summary = report();
    if (result) score(summary, example, result);
    const indexes = (kind: string) =>
      summary.issues.filter((issue) => issue.kind === kind).map((issue) => issue.index);
    const { identifying, excess, inexact, uncovered, falseAlarms } = summary.counts;
    rows.push({
      id: example.id,
      defect: defectFor(example.format, result, summary),
      whole: indexes("whole"),
      fragments: indexes("fragment"),
      identifying,
      excess,
      inexact,
      uncovered,
      alarm: falseAlarms > 0,
    });
  }
  const pass: Pass = {
    pipeline,
    corpus,
    rows,
    outputDigest: digest(hashes),
    times,
    loadMs,
    peakKiB: process.resourceUsage().maxRSS,
  };
  writeFileSync(".benchmark/comparison/" + pipeline + ".json", JSON.stringify(pass));
  console.log(
    pipeline,
    Math.round(times.reduce((a, b) => a + b) / 1000) + "s",
    rows.length + " documents",
  );
};
const target = process.argv[2];
if (target !== "desktop" && target !== "context" && target !== "nym")
  throw new Error("Unknown comparison target");
await run(target);
