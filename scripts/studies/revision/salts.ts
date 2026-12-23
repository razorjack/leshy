import assert from "node:assert/strict";
import { scrub } from "../../../src/core/engine.ts";
import { resolveConfig } from "../../../src/core/config.ts";
import config from "../../../leshy.config.ts";
import { restore } from "../../climb/evaluate.ts";
import { digest } from "../../climb/score.ts";
import { verifyEdits } from "../../edition2/application.ts";
import { save } from "../budget-replay.ts";
import { loadRecords, fidelity } from "../transfer/projection.ts";
import { table } from "./tables.ts";

const [dir, out] = process.argv.slice(2);
assert(dir && out);
const rows = loadRecords(dir, "grep");
const reference = table("projection").filter(
  (r) => r.program === "grep" && r.arm === "ee" && r.track === "original",
);
assert.equal(rows.length, 384);
const records = [];
const layouts: string[] = [];
const control = new RegExp("\x1b" + String.raw`\[(?:K|[\d;]*m)`, "gu");
for (let seed = 0; seed <= 32; seed++) {
  const salt = seed ? "revision-grep-" + String(seed).padStart(2, "0") : "leshy-v1";
  const settings = resolveConfig(config, { salt });
  for (const [index, { row, data }] of rows.entries()) {
    const { input, id } = row;
    const result = await scrub(input, {
      config: settings,
      semantic: async () => restore(input, data.original),
    });
    verifyEdits(input, result);
    const { output, replacements } = result;
    const layout = digest(replacements.map((r) => [r.sourceStart, r.sourceEnd, r.type]));
    const hash = digest(result);
    if (!seed) {
      assert.equal(hash, reference[index]!.hash);
      layouts.push(layout);
    }
    assert.equal(layouts[index], layout);
    const hits = replacements.filter((r) =>
      [...input.matchAll(control)].some(
        (m) => m.index < r.sourceEnd && m.index + m[0].length > r.sourceStart,
      ),
    );
    const parts = hits.filter(
      (r) => input.slice(0, r.sourceStart).endsWith("\x1b[") && input[r.sourceStart] === "K",
    );
    assert(parts.length <= 1);
    const edit = parts[0];
    const fake = edit?.fake ?? "";
    const first = fake.codePointAt(0);
    records.push({
      seed,
      index,
      id,
      intersect: hits.length,
      source: edit ? input.slice(edit.sourceStart, edit.sourceEnd) : "",
      type: edit?.type ?? "",
      point: first ?? "",
      fake: fake ? digest(fake) : "",
      ...fidelity(input, output),
      hash,
    });
  }
  console.log(seed);
}
save(out, "salts", records);
