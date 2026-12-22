import assert from "node:assert/strict";
import { digest } from "../../climb/score.ts";
import { readPanel, render, open, strip } from "../../edition2/panel/input.ts";
import { loadPaired } from "../coordinate-capture.ts";
import { resolveBudget, save } from "../budget-replay.ts";
import { verifyEdits } from "../../edition2/application.ts";
import { score } from "../../edition2/panel/score.ts";
import { unstyled, styles } from "../../../src/core/detect/terminal.ts";

const [dir] = process.argv.slice(2);
assert(dir);
const incident = readPanel().incidents.find((i) => i.id === "b21")!;
const row = render(incident, "positive", "target");
const value = (m: { start: number; end: number }) => row.input.slice(m.start, m.end);
assert.deepEqual(row.marks.map(value), [
  "invoice.created",
  "Ridgepetal Labs",
  "invoice.voided",
  "Ridgepetal Labs",
  "Una Lakewell",
]);
const ids: number[][] = [];
const gliner = await loadPaired((_, tokens) => ids.push(tokens));
const records = [];
let reference: number[] | undefined;
const target = row.marks.at(-1)!;
const run = async (input: string, entries: Awaited<ReturnType<typeof gliner.pair>>["original"]) => {
  const { result } = await resolveBudget({ input }, "original", entries);
  verifyEdits(input, result);
  assert.equal(styles(input), styles(result.output));
  const person = score({ ...row, input }, [], result.replacements, result.output).targets.at(
    -1,
  )!.after;
  const kinds = result.replacements
    .filter((e) => e.sourceStart < target.end && e.sourceEnd > target.start)
    .map((e) => e.type);
  return { person, types: kinds.join("|") || "none", output: unstyled(result.output) };
};
try {
  for (let permutation = 0; permutation < 32; permutation++) {
    const order = permutation
      .toString(2)
      .padStart(5, "0")
      .replaceAll("0", "A")
      .replaceAll("1", "B");
    let i = 0;
    const input = row.input.replaceAll(open, () => (order[i++] === "A" ? open : "\x1b[35;1m"));
    assert.equal(i, 5);
    assert.equal(unstyled(input), strip(row.input));
    const { original, aligned } = await gliner.pair(input);
    assert.equal(ids.length, 1);
    const tokens = ids.shift()!;
    reference ??= tokens;
    assert.equal(tokens.length, reference.length);
    const changedIds = tokens.flatMap((id, k) => (id === reference?.[k] ? [] : [k]));
    for (const [track, entries] of [
      ["original", original],
      ["aligned", aligned],
    ] as const) {
      const result = await run(input, entries);
      const onA = await run(row.input, entries);
      const near = entries.filter((e) => e.start < target.end && e.end > target.start);
      const without = await run(
        input,
        entries.filter((e) => !near.includes(e)),
      );
      const only = await run(input, near);
      records.push({
        order,
        track,
        length: tokens.length,
        changed: changedIds.join("|"),
        person: result.person,
        types: result.types,
        onA: onA.person,
        without: without.person,
        only: only.person,
        proposals: digest(entries),
        output: digest(result.output),
      });
      if (permutation === 0 || permutation === 16) console.log(order, track, result, near);
    }
  }
} finally {
  await gliner.release();
}
save(dir, "invoice", records);
