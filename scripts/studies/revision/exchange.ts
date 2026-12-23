import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Span } from "../../../src/core/types.ts";
import type { Prediction } from "../../climb/evaluate.ts";
import { install, intervene, type Intervention } from "../repeat-intervention.ts";
import { panel, expand, mask, overlaps, type Example, type Range } from "../transfer/incidents.ts";
import { json, table } from "./tables.ts";

const [dir, out] = process.argv.slice(2);
assert(dir && out);
const check = install();
const { scrub } = await import("../../../src/core/engine.ts");
const { resolveConfig } = await import("../../../src/core/config.ts");
const { default: config } = await import("../../../leshy.config.ts");
const { restore } = await import("../../climb/evaluate.ts");
const { digest } = await import("../../climb/score.ts");
const { verifyEdits } = await import("../../edition2/application.ts");
const { save } = await import("../budget-replay.ts");
check();

const rows = panel().flatMap(expand);
const load = (name: string) => {
  const { data, hash, corpus } = JSON.parse(readFileSync(dir + "/" + name + ".json", "utf8")) as {
    data: Prediction[][];
    hash: string;
    corpus: string;
  };
  assert.equal(digest(rows), corpus);
  assert.equal(digest(data), hash);
  return data;
};
const runner =
  (row: Example, entries: Prediction[]) =>
  async (keep: string[], substitute?: Span[], removed: Range = row.local) => {
    const { input, local, remote, first } = row;
    const observed: Span[] = [];
    const settings: Intervention = {
      input,
      control: removed,
      removed,
      withhold: substitute !== undefined,
      restore: false,
      crossing: false,
      excluded: 0,
      observed,
    };
    if (substitute) settings.substitute = substitute;
    const result = await intervene(settings, () =>
      scrub(input, {
        config: resolveConfig(config, { keep }),
        semantic: async () => restore(input, entries),
      }),
    );
    verifyEdits(input, result);
    const lines = result.output.split("\n");
    assert.equal(lines.length, 2);
    return {
      hash: digest(result),
      output: result.output,
      line: digest(lines[first === "local" ? 1 : 0]),
      remote: mask(input, remote, result),
      observed,
      selected: observed.filter((s) => overlaps(s, local)),
    };
  };
const gliner = load("gliner");
const records = [];
const witnesses = [];
for (const trial of table("keep")) {
  const index = Number(trial.index);
  const row = rows[index]!;
  const { id, input, local, remote, relation, first } = row;
  const label = input.slice(local.start, local.end);
  const run = runner(row, gliner[index]!);
  const off = await run([]),
    on = await run([label]);
  assert.equal(off.hash, trial.baseline);
  assert.equal(on.hash, trial.kept);
  assert.equal((await run([], off.selected)).hash, off.hash);
  assert.equal((await run([label], on.selected)).hash, on.hash);
  const withheld = await run([], on.selected),
    supplied = await run([label], off.selected);
  const outside = off.observed.find((s) => !overlaps(s, local) && !overlaps(s, remote));
  const placebo = outside ? await run([], [], outside) : undefined;
  records.push({
    index,
    id,
    relation,
    first,
    off: off.line,
    on: on.line,
    withheld: withheld.line,
    supplied: supplied.line,
    sameOff: +(off.hash === withheld.hash),
    sameOn: +(on.hash === supplied.hash),
    control: placebo?.line ?? "",
    controlMask: placebo?.remote ?? "",
    before: off.remote,
    after: on.remote,
  });
  if ([18, 260, 610, 640, 641, 688, 692, 694].includes(index))
    witnesses.push({
      index,
      input,
      local,
      remote,
      entries: gliner[index],
      off,
      on,
      withheld,
      supplied,
      placebo,
    });
}
save(out, "lines", records);
json(out, "exchange-examples", witnesses);
const demo = load("demo");
const gains = [];
for (const hit of table("deletions").filter((r) => r.model === "demo" && Number(r.gained) > 0)) {
  const index = rows.findIndex(
    (r) =>
      r.role === "technical" &&
      r.id === hit.id &&
      r.relation === hit.relation &&
      r.first === hit.first,
  );
  const row = rows[index]!,
    entries = demo[index]!;
  const pos = entries.findIndex((p) => p.start === Number(hit.start) && p.end === Number(hit.end));
  assert(pos >= 0);
  const before = await runner(row, entries)([]);
  const changed = entries.slice();
  const [entry] = changed.splice(pos, 1);
  const after = await runner(row, changed)([]);
  assert.equal(before.remote, hit.before);
  assert.equal(after.remote, hit.after);
  const omitted = await runner(row, entries)([], [], entry!);
  const originalSeed = await runner(row, changed)([], before.observed, row.line);
  const shorterSeed = await runner(row, entries)([], after.observed, row.line);
  changed.splice(pos, 0, entry!);
  assert.equal((await runner(row, changed)([])).hash, before.hash);
  gains.push({
    index,
    input: row.input,
    entries,
    pos,
    before,
    after,
    omitted,
    originalSeed,
    shorterSeed,
  });
}
assert.equal(gains.length, 4);
json(out, "gains", gains);
