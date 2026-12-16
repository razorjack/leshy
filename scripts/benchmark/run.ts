import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolveConfig } from "../../src/core/config.ts";
import { detect, scrub } from "../../src/core/engine.ts";
import { detectSemantic } from "../../src/core/detect/semantic/detect.ts";
import { DEFAULT_MODEL } from "../../src/core/detect/semantic/models.ts";
import type { Span } from "../../src/core/types.ts";
import { loadGlinerNode } from "../spike/gliner-node.ts";
import { samples, hardSamples } from "../../tests/fixtures/samples.ts";
import { addScores, evaluateSample } from "../spike/evaluate.ts";
import { corpus } from "./corpus.ts";
import { report, record } from "./score.ts";

const config = resolveConfig();
const backend = process.argv[2] ?? DEFAULT_MODEL;
const load = async (): Promise<(input: string) => Promise<Span[]>> => {
  if (backend === "rules") return () => Promise.resolve([]);
  if (backend !== DEFAULT_MODEL) {
    const { loadClassifier } = await import("./classifier.ts");
    return loadClassifier(backend);
  }
  const gliner = await loadGlinerNode(DEFAULT_MODEL);
  return (input) => detectSemantic(input, config.detectors, gliner, config.semantic.threshold);
};

const examples = corpus("test");
const digest = createHash("sha256").update(JSON.stringify(examples)).digest("hex");
const summary = report();
const timings: number[] = [];
const details = [];
const start = performance.now();
const semantic = await load();
const loadMs = performance.now() - start;
await scrub("Hello Jan Kowalski", { config, semantic });
for (const example of examples) {
  const before = performance.now();
  const { replacements } = await scrub(example.input, { config, semantic });
  timings.push(performance.now() - before);
  const predictions = replacements.map(({ sourceStart, sourceEnd, type }) => ({
    start: sourceStart,
    end: sourceEnd,
    type,
  }));
  const score = record(summary, example, predictions);
  details.push({ ...example, predictions, score });
}
timings.sort((left, right) => left - right);
const percentile = (fraction: number) => timings[Math.ceil(fraction * timings.length) - 1];
const runtime = {
  loadMs,
  medianMs: percentile(0.5),
  p95Ms: percentile(0.95),
  totalMs: timings.reduce((sum, time) => sum + time, 0),
};
let fixtures = { full: 0, partial: 0, miss: 0, preserveViolations: 0 };
for (const sample of [...samples, ...hardSamples]) {
  const spans = await detect(sample.input, { config, semantic });
  const score = evaluateSample(sample, spans, false);
  fixtures = addScores(fixtures, score);
  if (score.partial || score.miss || score.preserveViolations) console.log(sample.name, score);
}
const result = { backend, digest, runtime, fixtures, ...summary };
mkdirSync(".benchmark", { recursive: true });
writeFileSync(".benchmark/" + backend + ".json", JSON.stringify(result, null, 2) + "\n");
writeFileSync(
  ".benchmark/" + backend + ".jsonl",
  details.map((detail) => JSON.stringify(detail)).join("\n") + "\n",
);
console.log({ backend, digest, runtime, fixtures, overall: summary.overall });
