import { writeFileSync } from "node:fs";
import { resolveConfig } from "../../../src/core/config.ts";
import { scrub } from "../../../src/core/engine.ts";
import { detectSemantic } from "../../../src/core/detect/semantic/detect.ts";
import { loadGlinerNode } from "../../spike/gliner-node.ts";
import { loadClassifier } from "../classifier.ts";
import { record, report, counts } from "../score.ts";
import { debugCorpus } from "./debug.ts";

const config = resolveConfig();
const desktop = await loadGlinerNode(config.semantic.model);
const demo = await loadClassifier("pii-small");
const examples = debugCorpus();
const rows = [["model", ...Object.keys(counts())]];
for (const id of ["gliner-x-small", "pii-small"]) {
  const summary = report();
  const semantic =
    id === "pii-small"
      ? demo
      : (input: string) =>
          detectSemantic(input, config.detectors, desktop, config.semantic.threshold);
  for (const example of examples) {
    const { replacements } = await scrub(example.input, { config, semantic });
    record(
      summary,
      example,
      replacements.map(({ sourceStart: start, sourceEnd: end, type }) => ({ start, end, type })),
    );
  }
  rows.push([id, ...Object.values(summary.overall).map(String)]);
}
writeFileSync(".benchmark/v1/shipped.csv", rows.map((row) => row.join(",")).join("\n") + "\n");
