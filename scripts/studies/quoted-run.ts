/// <reference types="node" />
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { scrub } from "../../src/core/engine.ts";
import { verifyWeights } from "../climb/identity.ts";
import { predictor } from "../climb/predict.ts";
import { digest } from "../climb/score.ts";
import { candidate } from "../race/tracks/nym.ts";
import { desktopCases, desktopOutcome, type DesktopOutcome } from "./desktop-choice.ts";
import { quotedEvidence } from "./quoted-values.ts";

const [suite, dir] = process.argv.slice(2);
if (!dir || (suite !== "develop" && suite !== "quoted"))
  throw Error("Expected development suite and directory");
const rows = desktopCases(suite);
const corpus = digest(rows);
const strategies = ["unchanged", "isolated", "contextual", "both"] as const;
type Strategy = (typeof strategies)[number];
const results = new Map<Strategy, DesktopOutcome[]>(strategies.map((strategy) => [strategy, []]));
const { config, select } = candidate.build(candidate.defaults);
await verifyWeights("nym-small");
const infer = await predictor("nym-small");
mkdirSync(dir);
let inspected = 0;
for (const row of rows) {
  const { input } = row;
  const primary = await infer(input);
  const evidence = await quotedEvidence(input, infer);
  inspected += evidence.length;
  let baseline: DesktopOutcome | undefined;
  for (const [strategy, records] of results) {
    const spans = primary.slice();
    for (const { isolated, contextual } of evidence) {
      if (strategy === "isolated" && isolated) spans.push(isolated);
      if (strategy === "contextual" && contextual) spans.push(contextual);
      if (strategy === "both" && isolated && contextual) spans.push(contextual);
    }
    if (baseline && spans.length === primary.length) {
      records.push(baseline);
      continue;
    }
    const semantic = async () => select(input, () => spans);
    const record = desktopOutcome(row, await scrub(input, { config, semantic }));
    if (strategy === "unchanged") baseline = record;
    records.push(record);
  }
}
for (const [model, records] of results) {
  const outputs = digest(records.map((record) => record.output));
  writeFileSync(
    join(dir, model + ".json"),
    JSON.stringify({ suite, model, corpus, outputs, inspected, records }),
    { flag: "wx" },
  );
  console.log(model, rows.length, inspected, outputs);
}
