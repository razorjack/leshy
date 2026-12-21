/// <reference types="node" />
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolveConfig } from "../../src/core/config.ts";
import { detect } from "../../src/core/engine.ts";
import type { ScrubResult } from "../../src/core/types.ts";
import { restore, type Prediction } from "../climb/evaluate.ts";
import { digest } from "../climb/score.ts";
import { boundaryRenderer } from "./boundary-screen.ts";
import { displaySeparators } from "./crossing-display.ts";
import { alternatives, policies } from "./crossing-policy.ts";
import { repeatCases } from "./crossing-repeat.ts";
import { salts } from "./extension-replay.ts";

const file = process.argv[2];
assert(file);
const rows = repeatCases();
const records = readFileSync(file, "utf8").trim().split("\n");
assert.equal(rows.length, records.length);
const render = await boundaryRenderer();
const settings = salts.map((salt) => resolveConfig({ salt }));
const firstLine = (input: string, result: ScrubResult) => {
  const end = input.indexOf("\n");
  const spans = result.replacements.filter((s) => s.sourceStart < end);
  assert(spans.every((s) => s.sourceEnd <= end));
  return digest([result.output.split("\n")[0], spans]);
};
const signatures = new Map<string, string>();
const key = (id: string, salt: number, policy: string) => [id, salt, policy].join("/");
for (const [i, row] of rows.entries()) {
  if (!["single", "two", "mixed", "initial"].includes(row.format)) continue;
  const entry = JSON.parse(records[i]!) as {
    input: string;
    original: Prediction[];
    aligned: Prediction[];
  };
  const input = row.input;
  assert.equal(entry.input, digest(input));
  const original = restore(input, entry.original);
  const old = await detect(input, { config: settings[0]!, semantic: async () => original });
  const options = alternatives(input, old, original, restore(input, entry.aligned));
  for (const [salt, setting] of settings.entries()) {
    const baseline = await render(input, old, setting);
    signatures.set(key(row.id, salt, "original"), firstLine(input, baseline));
    for (const [policy, spans] of options)
      signatures.set(
        key(row.id, salt, policy),
        firstLine(
          input,
          policy === "display"
            ? displaySeparators(input, baseline, spans, setting.keep)
            : await render(input, spans, setting),
        ),
      );
  }
}
console.log("edit,salt,policy,pairs,baselineChanged,candidateChanged,newChanges,resolved");
for (const edit of ["two", "initial", "mixed"]) {
  const pairs = rows.filter((row) => row.format === edit);
  for (const salt of settings.keys())
    for (const policy of policies) {
      let before = 0,
        after = 0,
        added = 0,
        resolved = 0;
      for (const row of pairs) {
        const ref = row.id.replace(edit + "/", "single/");
        assert.equal(
          row.input.split("\n")[0],
          rows.find((r) => r.id === ref)!.input.split("\n")[0],
        );
        const changed = (arm: string) => {
          const a = signatures.get(key(ref, salt, arm)),
            b = signatures.get(key(row.id, salt, arm));
          assert(a && b);
          return a !== b;
        };
        const a = changed("original"),
          b = changed(policy);
        before += +a;
        after += +b;
        added += +(!a && b);
        resolved += +(a && !b);
      }
      console.log([edit, salt, policy, pairs.length, before, after, added, resolved].join(","));
    }
}
