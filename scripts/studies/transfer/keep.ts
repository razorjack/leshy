import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import userConfig from "../../../leshy.config.ts";
import { resolveConfig } from "../../../src/core/config.ts";
import { scrub } from "../../../src/core/engine.ts";
import { restore, type Prediction } from "../../climb/evaluate.ts";
import { digest } from "../../climb/score.ts";
import { verifyEdits } from "../../edition2/application.ts";
import { delta } from "../../edition2/panel/score.ts";
import type { ScrubResult } from "../../../src/core/types.ts";
import { panel, expand, type Range } from "./incidents.ts";
import { save } from "../budget-replay.ts";

const [dir, out] = process.argv.slice(2);
assert(dir && out);
const rows = panel().flatMap(expand);
const batch = JSON.parse(readFileSync(dir + "/gliner.json", "utf8")) as {
  data: Prediction[][];
  hash: string;
  corpus: string;
};
assert.equal(digest(rows), batch.corpus);
assert.equal(digest(batch.data), batch.hash);
const mask = (input: string, region: Range, result: ScrubResult) =>
  Array.from(input.slice(region.start, region.end).matchAll(/[\p{L}\p{N}]/gu), (m) => {
    const i = region.start + m.index;
    return result.replacements.some((e) => e.sourceStart <= i && e.sourceEnd >= i + m[0].length)
      ? "1"
      : "0";
  }).join("");
const trials = [],
  requests = [];
for (const [index, row] of rows.entries()) {
  if (row.role !== "technical") continue;
  const { input, local, remote, id, relation, first } = row;
  const run = async (keep: string[]) => {
    const result = await scrub(input, {
      config: resolveConfig(userConfig, { keep }),
      semantic: async () => restore(input, batch.data[index]!),
    });
    verifyEdits(input, result);
    return result;
  };
  const base = await run([]);
  const eligible = base.replacements.some(
    (e) => e.sourceStart === local.start && e.sourceEnd === local.end,
  );
  if (!eligible) continue;
  const label = input.slice(local.start, local.end);
  const kept = await run([label]);
  assert.deepEqual(await run([]), base);
  const before = mask(input, remote, base),
    after = mask(input, remote, kept);
  const line = input.split("\n")[first === "local" ? 1 : 0]!;
  const restored = !mask(input, local, kept).includes("1");
  const change = delta(before, after);
  trials.push({
    id,
    relation,
    first,
    index,
    before,
    after,
    restored: +restored,
    absent: +!line.includes(label),
    ...change,
    baseline: digest(base),
    kept: digest(kept),
  });
  requests.push({ index, label, baseline: digest(base), kept: digest(kept) });
  if (process.env["SHOW_WITNESSES"] && change.lost && !line.includes(label))
    console.log(id, relation, first, input, base.output, kept.output);
}
save(out, "keep", trials);
writeFileSync(dir + "/keep.json", JSON.stringify({ corpus: digest(rows), requests }), {
  flag: "wx",
});
