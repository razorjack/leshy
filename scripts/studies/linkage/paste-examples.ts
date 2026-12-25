import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { ScrubResult } from "../../../src/core/types.ts";
import { digest } from "../../climb/score.ts";
import { json } from "../revision/tables.ts";
import { families, panel, salts } from "./panel.ts";
import { pasteBatch, presentations } from "./paste.ts";
import { pasteResult } from "./paste-score.ts";

const [dir, out] = process.argv.slice(2);
assert(dir && out);
const examples = [];
const salt = salts[0]!;
const collected = new Set<string>();
for (const family of families) {
  const batch = pasteBatch(family, salt);
  const { results, inputs, outputs } = JSON.parse(
    readFileSync(dir + "/paste-" + family + "-" + salt + ".json", "utf8"),
  ) as { results: ScrubResult[]; inputs: string; outputs: string };
  assert.equal(digest(batch), inputs);
  assert.equal(digest(results), outputs);
  const index = new Map(batch.map((request, i) => [request.input, results[i]!]));
  for (const row of panel(family).flatMap(presentations)) {
    const score = pasteResult(row, index);
    if (score.coverage !== "1".repeat(12) || score.readable !== "111") continue;
    const flip = row.style === "full" && score.across[0] !== score.across[1];
    if (!flip && !(row.style === "fullLast" && score.across === "-c-" && !collected.has(family)))
      continue;
    if (!flip) collected.add(family);
    const { id, order, fail, reply, style } = row;
    const records = [row.b, row.c, row.joint, row.reverse].map(({ input }) => {
      const result = index.get(input)!;
      return {
        output: result.output,
        edits: result.replacements.map(({ sourceStart, sourceEnd, type, fake }) => [
          sourceStart,
          sourceEnd,
          type,
          fake,
        ]),
      };
    });
    examples.push({
      id,
      order,
      fail,
      reply,
      style,
      across: score.across,
      input: row.joint.input,
      records,
    });
  }
}
json(out, "paste-examples", examples);
