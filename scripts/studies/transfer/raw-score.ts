import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { digest } from "../../climb/score.ts";
import { verifyEdits } from "../../edition2/application.ts";
import { resolveBudget, save, type Track } from "../budget-replay.ts";
import type { Observed } from "../style-order.ts";
import { raw } from "./raw.ts";

const [dir, out] = process.argv.slice(2);
assert(dir && out);
const pairs = raw();
const batch = JSON.parse(readFileSync(dir + "/raw.json", "utf8")) as {
  corpus: string;
  hash: string;
  data: Observed[];
};
assert.equal(batch.corpus, digest(pairs.flat()));
assert.equal(batch.hash, digest(batch.data));
assert.equal(batch.data.length, pairs.length * 2);
const measure = async (row: (typeof pairs)[number][number], data: Observed, track: Track) => {
  const { result } = await resolveBudget(row, track, data[track]);
  verifyEdits(row.input, result);
  const mask = row.targets
    .map((target) =>
      target
        .map(
          (m) => +result.replacements.some((e) => e.sourceStart <= m.start && m.end <= e.sourceEnd),
        )
        .join(""),
    )
    .join("|");
  return { mask, alarm: +(row.clean && row.input !== result.output), hash: digest(result) };
};
const records = [];
for (const [i, [a, b]] of pairs.entries()) {
  const x = batch.data[i * 2]!,
    y = batch.data[i * 2 + 1]!;
  for (const track of ["original", "aligned", "nym"] as const) {
    const first = await measure(a, x, track),
      second = await measure(b, y, track);
    const heldA = await measure(b, x, track),
      heldB = await measure(a, y, track);
    if (!a.events) assert.deepEqual(first, second);
    const key = track === "nym" ? "nymShapes" : "glinerShapes";
    records.push({
      panel: a.panel,
      id: a.id,
      side: a.clean ? "clean" : "positive",
      events: a.events,
      overlap: +a.overlap,
      track,
      sameShape: +(digest(x[key]) === digest(y[key])),
      a: first.mask,
      b: second.mask,
      heldA: heldA.mask,
      heldB: heldB.mask,
      alarmA: first.alarm,
      alarmB: second.alarm,
      outputA: first.hash,
      outputB: second.hash,
    });
  }
}
save(out, "raw", records);
console.log(batch.corpus, batch.hash);
