/// <reference types="node" />
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolveConfig } from "../../src/core/config.ts";
import { scrub } from "../../src/core/engine.ts";
import type { Span } from "../../src/core/types.ts";
import { restore, type Prediction } from "../climb/evaluate.ts";
import { digest } from "../climb/score.ts";
import { watching } from "./coordinate-hooks.ts";
import { crossingCases } from "./crossing-cases.ts";
import { crosses, sameHit } from "./crossing-policy.ts";
import { extensionCases } from "./extension-cases.ts";
import { reading } from "./extension-measures.ts";

assert.equal(process.env.LESHY_CROSSING_TRACE, "1");
const [suite, file] = process.argv.slice(2);
assert(suite && file);
const rows = suite === "reset" ? crossingCases() : extensionCases(suite);
const records = readFileSync(file, "utf8").trim().split("\n");
assert.equal(rows.length, records.length);
const config = resolveConfig();
const counts = new Map<string, number[]>();
const returns = new Map<string, number>();
for (const [i, row] of rows.entries()) {
  const entry = JSON.parse(records[i]!) as {
    i: number;
    input: string;
    original: Prediction[];
    aligned: Prediction[];
  };
  assert.equal(entry.i, i);
  assert.equal(entry.input, digest(row.input));
  if (!row.gold.length) continue;
  const original = restore(row.input, entry.original);
  const stages = new Map<string, Span[]>([["prediction", original]]);
  watching((stage, spans) => {
    if (stages.has("scan") && !stages.has("terminal") && stage !== "terminal") return;
    if (!stage.startsWith("reject-")) stages.set(stage, spans.slice());
  });
  const run = (spans: Span[]) => scrub(row.input, { config, semantic: async () => spans });
  const result = await run(original);
  watching();
  const final = stages.get("selections");
  assert(final && stages.has("terminal"));
  for (const mark of row.gold) {
    if (!reading(row.input, mark, result).partial) continue;
    if (
      !entry.aligned.some(
        (s) => s.type === "person" && s.start === mark.start && s.end === mark.end,
      )
    )
      continue;
    const hit = final.find((s) => crosses(s, mark));
    if (!hit) continue;
    const first = (predicate: (s: Span) => boolean) =>
      Array.from(stages).find(([, spans]) => spans.some(predicate))![0];
    const key = [first((s) => crosses(s, mark)), first((s) => sameHit(s, hit))].join(",");
    const values = counts.get(key) ?? [0, 0, 0, 0];
    const local = original.filter((s) => s.start < hit.end && s.end > hit.start);
    const recurs = async (spans: Span[]) =>
      (await run(spans)).replacements.some(
        (r) => r.sourceStart === hit.start && r.sourceEnd === hit.end && r.type === hit.type,
      );
    const distant = original.filter((s) => !local.includes(s));
    const replay = new Map<string, Span[]>();
    watching((stage, spans) => {
      if (replay.has("scan") && !replay.has("terminal") && stage !== "terminal") return;
      if (!stage.startsWith("reject-")) replay.set(stage, spans.slice());
    });
    const returned = await recurs(distant);
    watching();
    if (returned) {
      const stage = Array.from(replay).find(([, spans]) =>
        spans.some((s) => s.start === hit.start && s.end === hit.end && s.type === hit.type),
      )![0];
      returns.set(stage, (returns.get(stage) ?? 0) + 1);
    }
    counts.set(key, [
      values[0]! + 1,
      values[1]! + Number(await recurs([])),
      values[2]! + Number(await recurs(local)),
      values[3]! + Number(returned),
    ]);
  }
}
for (const stage of returns.keys()) assert.equal(stage, "repeats");
console.log("suite,firstCross,firstFinalHit,mentions,rulesOnly,localOnly,returnedAtRepeats");
for (const [key, values] of counts) console.log([suite, key, ...values].join(","));
