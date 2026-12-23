import assert from "node:assert/strict";
import { unstyled, styles } from "../../../src/core/detect/terminal.ts";
import { digest } from "../../climb/score.ts";
import { verifyEdits } from "../../edition2/application.ts";
import { open } from "../../edition2/panel/input.ts";
import { resolveBudget } from "../budget-replay.ts";
import { loadPaired } from "../coordinate-capture.ts";
import { scenarios } from "./fixtures.ts";
import { json, table } from "./tables.ts";

const [out] = process.argv.slice(2);
assert(out);
const { row } = scenarios("old").find((x) => x.id === "b21")!;
const prior = table("invoice");
const model = await loadPaired();
const outputs = [];
try {
  for (const order of new Set(prior.map((r) => r.order!))) {
    let i = 0;
    const input = row.input.replaceAll(open, () => (order[i++] === "A" ? open : "\x1b[35;1m"));
    assert.equal(i, 5);
    const pair = await model.pair(input);
    for (const track of ["original", "aligned"] as const) {
      const entries = pair[track];
      const expected = prior.find((r) => r.order === order && r.track === track)!;
      assert.equal(digest(entries), expected.proposals);
      const { result } = await resolveBudget({ input }, "original", entries);
      verifyEdits(input, result);
      assert.equal(styles(input), styles(result.output));
      const text = unstyled(result.output);
      assert.equal(digest(text), expected.output);
      outputs.push({
        order,
        track,
        text,
        edits: result.replacements.map((e) => [e.sourceStart, e.sourceEnd, e.type, e.fake]),
      });
    }
  }
} finally {
  await model.release();
}
assert.equal(outputs.length, 64);
json(out, "invoices", outputs);
