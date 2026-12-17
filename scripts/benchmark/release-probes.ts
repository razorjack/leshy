/// <reference types="node" />
import { resolveConfig } from "../../src/core/config.ts";
import { detectSemantic } from "../../src/core/detect/semantic/detect.ts";
import { scrub } from "../../src/core/engine.ts";
import { loadGlinerNode } from "../spike/gliner-node.ts";

import { cleanDocuments } from "../../tests/fixtures/cleanDocuments.ts";
import { coverage } from "../../tests/fixtures/coverage.ts";
import { probes, probeInput } from "../../tests/fixtures/release.ts";

const config = resolveConfig();
const gliner = await loadGlinerNode(config.semantic.model);
const semantic = (input: string) =>
  detectSemantic(input, config.detectors, gliner, config.semantic.threshold);

const inspect = async (marked: string) => {
  const { input, fragments } = probeInput(marked);
  const rules = await scrub(input, { config });
  const full = await scrub(input, { config, semantic });
  if (input.startsWith("{") || input.startsWith("[")) {
    JSON.parse(rules.output);
    JSON.parse(full.output);
  }
  const unchanged = [...rules.replacements, ...full.replacements].filter(
    (span) => span.fake === input.slice(span.sourceStart, span.sourceEnd),
  );
  return {
    rules: fragments.filter((fragment) => rules.output.includes(fragment)),
    full: fragments.filter((fragment) => full.output.includes(fragment)),
    unchanged: unchanged.map((span) => span.fake),
    output: full.output,
  };
};

let rulesLeaks = 0;
let fullLeaks = 0;
for (const [name, marked] of Object.entries(probes)) {
  const findings = await inspect(marked);
  if (findings.rules.length) rulesLeaks++;
  if (findings.full.length) fullLeaks++;
  if (findings.unchanged.length) process.exitCode = 1;
  console.log(JSON.stringify({ name, ...findings }));
}
console.log("Cases retaining at least one marked fragment", {
  cases: Object.keys(probes).length,
  rules: rulesLeaks,
  full: fullLeaks,
});
if (rulesLeaks || fullLeaks) process.exitCode = 1;

// The unit tests cover these with rules alone. The model must not undo that.
let coverageLeaks = 0;
const coverageCases = Object.values(coverage).flat();
for (const marked of coverageCases) {
  const { input, fragments } = probeInput(marked);
  const { output } = await scrub(input, { config, semantic });
  const leaked = fragments.filter((fragment) => output.includes(fragment));
  if (leaked.length === 0) continue;
  coverageLeaks++;
  console.log(JSON.stringify({ input, leaked }));
}
console.log("Coverage cases retaining a marked fragment", {
  cases: coverageCases.length,
  full: coverageLeaks,
});
if (coverageLeaks) process.exitCode = 1;

let changedByRules = 0;
let changedByModel = 0;
for (const document of cleanDocuments) {
  const rules = await scrub(document, { config });
  const full = await scrub(document, { config, semantic });
  if (rules.output !== document) changedByRules++;
  if (full.output !== document) changedByModel++;
  for (const { sourceStart, sourceEnd, detector } of full.replacements)
    console.log(
      JSON.stringify({ falsePositive: document.slice(sourceStart, sourceEnd), detector }),
    );
}
console.log("Clean documents changed", {
  documents: cleanDocuments.length,
  rules: changedByRules,
  full: changedByModel,
});
