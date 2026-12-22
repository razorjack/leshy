import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { stripVTControlCharacters } from "node:util";
import { digest } from "../../climb/score.ts";
import { save } from "../budget-replay.ts";
import type { Observed } from "../style-order.ts";
import { replay, summarize, documents } from "../style-order-score.ts";
import { emissions, programs } from "./programs.ts";

const [dir, out] = process.argv.slice(2);
assert(dir && out);
const totals = [],
  records = [],
  identities = [];
const escape = "\x1b";
const command = new RegExp(escape + "\\[[\\d;]*[mK]", "g");
const controls = (text: string) => text.match(command) ?? [];
type Trial = Awaited<ReturnType<typeof replay>>;
const verifyControls = (input: string, output: string) => {
  const stripped = output.replaceAll(command, "");
  return stripped.includes("\x1b") || digest(controls(input)) !== digest(controls(output));
};
const changed = (a: string, b: string) =>
  stripVTControlCharacters(a) !== stripVTControlCharacters(b);

for (const program of programs) {
  const variants = emissions(program);
  const rows = variants.flat();
  const batch = JSON.parse(readFileSync(dir + "/" + program + ".json", "utf8")) as {
    corpus: string;
    hash: string;
    data: Observed[];
  };
  assert.equal(batch.corpus, digest(rows));
  assert.equal(batch.hash, digest(batch.data));
  assert.equal(batch.data.length, rows.length);
  identities.push({ program, rows: rows.length, corpus: batch.corpus, predictions: batch.hash });
  const sample = (index: number, i: number) => ({ row: rows[index]!, data: batch.data[index]!, i });
  for (const track of ["original", "aligned", "nym"] as const) {
    const trials: Trial[] = [];
    const first = variants[0]!;
    for (const [i, row] of first.entries()) {
      const x = sample(i, i);
      const y = sample(program === "plain" ? i : i + first.length, i);
      const trial = await replay(x, y, track, "default");
      trials.push(trial);
      const { a, b, ab, ba } = trial;
      const masks = (value: typeof a) => value.masks.join("|");
      records.push({
        program,
        track,
        id: row.id,
        side: row.clean ? "clean" : "positive",
        a: masks(a),
        b: masks(b),
        heldA: masks(ab),
        heldB: masks(ba),
        equalShapes: +trial.equal,
        alarmA: +a.alarm,
        alarmB: +b.alarm,
        commandsBrokenA: +verifyControls(row.input, a.raw.output),
        commandsBrokenB: +verifyControls(y.row.input, b.raw.output),
        visibleChanged: +changed(a.raw.output, b.raw.output),
        visibleHeld: +(
          changed(a.raw.output, ab.raw.output) || changed(b.raw.output, ba.raw.output)
        ),
      });
    }
    const group = records.slice(-first.length);
    assert.equal(first.length, 192);
    const summary = summarize(trials, "all");
    assert.equal(summary.mentions, 139);
    totals.push({
      program,
      track,
      ...summary,
      ...documents(trials),
      allShapes: trials.filter((t) => t.equal).length,
      damagedA: group.filter((r) => r.commandsBrokenA).length,
      damagedB: group.filter((r) => r.commandsBrokenB).length,
      strippedChanges: group.filter((r) => r.visibleChanged).length,
      strippedHeld: group.filter((r) => r.visibleHeld).length,
    });
  }
}
save(out, "program-inputs", identities);
save(out, "programs", totals);
save(out, "messages", records);
