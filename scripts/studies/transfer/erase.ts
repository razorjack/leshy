import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripVTControlCharacters } from "node:util";
import { readPanel, render, sides } from "../../edition2/panel/input.ts";
import { digest } from "../../climb/score.ts";
import { loadPaired } from "../coordinate-capture.ts";
import { save } from "../budget-replay.ts";
import { measure } from "../style-order-score.ts";
import type { Observed } from "../style-order.ts";
import { codes, emissions, project } from "./programs.ts";

const [dir, out] = process.argv.slice(2);
assert(dir && out);
const erase = "\x1b[K",
  reset = "\x1b[m";
const command = new RegExp("\x1b" + String.raw`\[([\d;]*)([Km])`, "g");
const sequences = (text: string) => [...text.matchAll(command)].map((m) => m[0]);

// Only these fixtures: two permutations of bold magenta, reset and
// erase-to-end while writing forward on a fresh line.
const visual = (input: string, opening: string) => {
  let state = false,
    offset = 0;
  const cells: string[] = [];
  for (const m of input.matchAll(command)) {
    assert(m[0] === erase || m[0] === reset || m[0] === opening);
    cells.push(...Array(m.index - offset).fill(state ? "1" : "0"));
    if (m[0] !== erase) state = m[0] === opening;
    offset = m.index + m[0].length;
  }
  assert(!state);
  const plain = stripVTControlCharacters(input);
  cells.push(...Array(input.length - offset).fill("0"));
  assert.equal(plain.length, cells.length);
  return cells.join("");
};
const source = readPanel().incidents.flatMap((i) => sides.map((side) => render(i, side, "plain")));
const raw = emissions("grep").flat();
const base = JSON.parse(readFileSync(dir + "/grep.json", "utf8")) as {
  corpus: string;
  hash: string;
  data: Observed[];
};
assert.equal(digest(raw), base.corpus);
assert.equal(digest(base.data), base.hash);
const shapes: number[][] = [];
const gliner = await loadPaired((s) => shapes.push(s));
const rows = [];
const damage = (input: string, output: string) => {
  const stripped = output.replaceAll(command, "");
  const broken =
    sequences(input).join("") !== sequences(output).join("") || stripped.includes("\x1b");
  return {
    broken: +broken,
    remnant: +stripped.includes("\x1b"),
    lost: input.split(erase).length - output.split(erase).length,
  };
};
try {
  for (const [index, row] of raw.entries()) {
    const data = base.data[index]!;
    const code = codes[Math.floor(index / source.length)]!;
    const opening = "\x1b[" + code + "m";
    const attrs = visual(row.input, opening);
    assert.equal(row.input.split(erase).length, 7);
    const matched = row.input.replaceAll(opening + erase, reset + opening).replaceAll(erase, reset);
    const shorter = row.input.replaceAll(erase, "");
    assert.equal(matched.length, row.input.length);
    assert.equal(shorter.length, row.input.length - 18);
    for (const [arm, input] of [
      ["reset", matched],
      ["short", shorter],
    ] as const) {
      const adjusted = project(source[index % source.length]!, input);
      assert.equal(visual(input, opening), attrs);
      if (arm === "reset") assert.deepEqual(row.marks, adjusted.marks);
      const { original, aligned, windows } = await gliner.pair(input);
      const next = {
        original,
        aligned,
        windows: digest(windows),
        glinerShapes: shapes.splice(0),
        nym: [],
        nymShapes: [],
      };
      for (const track of ["original", "aligned"] as const) {
        const score = (r: typeof adjusted, d: Observed) => measure(r, d, track, "default");
        const a = await score(row, data),
          b = await score(adjusted, next);
        const before = damage(row.input, a.raw.output),
          after = damage(input, b.raw.output);
        const masks = (trial: typeof a) => trial.masks.join("|");
        const held = arm === "reset" ? await score(adjusted, data) : null;
        const reverse = arm === "reset" ? await score(row, next) : null;
        rows.push({
          id: row.id,
          side: row.clean ? "clean" : "positive",
          code,
          track,
          arm,
          sameShape: +(digest(data.glinerShapes) === digest(next.glinerShapes)),
          before: masks(a),
          after: masks(b),
          held: held ? masks(held) : "",
          reverse: reverse ? masks(reverse) : "",
          alarmA: +a.alarm,
          alarmB: +b.alarm,
          damagedA: before.broken,
          damagedB: after.broken,
          lostErase: before.lost,
          fragment: before.remnant,
          damagedHeld: held ? damage(input, held.raw.output).broken : "",
          damagedReverse: reverse ? damage(row.input, reverse.raw.output).broken : "",
          prediction: digest(next[track]),
          output: b.result,
        });
        if (before.broken && process.env["SHOW_WITNESSES"])
          console.log(row.id, arm, track, code, JSON.stringify(a.raw.output));
      }
    }
  }
} finally {
  await gliner.release();
}
save(out, "erase", rows);
