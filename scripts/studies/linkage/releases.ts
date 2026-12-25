import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import type { ScrubResult } from "../../../src/core/types.ts";
import { verifyEdits } from "../../edition2/application.ts";
import { families, panel, requests, salts } from "./panel.ts";
import { load } from "./roster.ts";

// Restrict the export to the synthetic tickets regenerated from the frozen prompt layouts.
const release = (input: string, result: ScrubResult) => {
  verifyEdits(input, result);
  const edits = result.replacements.map(({ sourceStart, sourceEnd, start, end }) => [
    sourceStart,
    sourceEnd,
    start,
    end,
  ]);
  return { output: result.output, edits };
};

const [desktop, demo, out] = process.argv.slice(2);
assert(desktop && demo && out);
const lines = [];
const salt = salts[0]!;
for (const family of families) {
  const desktopRows = load(desktop, family, salt);
  const demoRows = load(demo, family, salt);
  assert.equal(desktopRows.receipt.inputs, demoRows.receipt.inputs);
  for (const { input, overrides } of requests(panel(family), salt)) {
    const key = JSON.stringify([overrides.salt, input]);
    const row = {
      family,
      salt: overrides.salt,
      input,
      desktop: release(input, desktopRows.index.get(key)!),
      demo: release(input, demoRows.index.get(key)!),
    };
    lines.push(JSON.stringify(row));
  }
}
assert.equal(lines.length, 1944);
writeFileSync(out + "/primary.jsonl", lines.join("\n") + "\n", { flag: "wx" });
