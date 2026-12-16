import { mkdirSync, writeFileSync } from "node:fs";
import { resolveConfig } from "../../src/core/config.ts";
import { detect } from "../../src/core/engine.ts";
import { DEFAULT_MODEL } from "../../src/core/detect/semantic/models.ts";
import { detectSemantic } from "../../src/core/detect/semantic/detect.ts";
import { loadGlinerNode } from "../spike/gliner-node.ts";
import type { Span } from "../../src/core/types.ts";
import { corpus, type Example } from "./corpus.ts";
import { record, report } from "./score.ts";

const levels = [0.15, 0.25, 0.35, 0.45, 0.55, 0.65, 0.75];
const config = resolveConfig({ semantic: { threshold: 0.35 } });
const model = await loadGlinerNode(DEFAULT_MODEL);

// Greedy decoding takes higher scores first. Once decoded at the lowest
// cutoff, filtering reproduces detectSemantic's per-detector thresholds.
const calibration: { example: Example; candidates: Span[] }[] = [];
for (const example of corpus("calibration")) {
  const candidates = await detectSemantic(
    example.input,
    config.detectors,
    model,
    Math.min(...levels),
  );
  calibration.push({ example, candidates });
}

const evaluate = async (thresholds: Record<string, number>) => {
  const summary = report();
  for (const { example, candidates } of calibration) {
    const spans = candidates.filter((span) => span.score >= thresholds[span.type]!);
    const predictions = await detect(example.input, {
      config,
      semantic: () => Promise.resolve(spans),
    });
    record(summary, example, predictions);
  }
  return { ...thresholds, ...summary.overall };
};

const baseline = await evaluate({ person: 0.35, org: 0.35, address: 0.35 });
const trials = [];
for (const person of levels) {
  for (const org of levels) {
    for (const address of levels) {
      trials.push(await evaluate({ person, org, address }));
    }
  }
}

const eligible = trials.filter(
  (trial) => trial.exposed <= baseline.exposed && trial.falseAlarms <= baseline.falseAlarms,
);
eligible.sort(
  (left, right) =>
    right.full - left.full ||
    left.exposed - right.exposed ||
    left.excess - right.excess ||
    right.exact - left.exact,
);
console.log({ baseline, selected: eligible[0] });
mkdirSync(".benchmark", { recursive: true });
writeFileSync(
  ".benchmark/calibration.json",
  JSON.stringify({ baseline, selected: eligible[0], trials }, null, 2) + "\n",
);
