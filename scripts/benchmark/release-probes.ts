/// <reference types="node" />
import { resolveConfig } from "../../src/core/config.ts";
import { detectSemantic } from "../../src/core/detect/semantic/detect.ts";
import { scrub } from "../../src/core/engine.ts";
import { loadGlinerNode } from "../spike/gliner-node.ts";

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
