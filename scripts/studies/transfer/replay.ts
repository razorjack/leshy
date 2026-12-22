import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import type { Prediction } from "../../climb/evaluate.ts";
import { install, intervene, type Intervention } from "../repeat-intervention.ts";
import { panel, expand, select, inside, overlaps, type Example, type Range } from "./incidents.ts";

const [dir, out, mode] = process.argv.slice(2);
assert(dir && out && (mode === "reference" || mode === "study"));
const check = mode === "study" ? install() : undefined;
const { digest } = await import("../../climb/score.ts");
const { resolveBudget, save } = await import("../budget-replay.ts");
const { verifyEdits } = await import("../../edition2/application.ts");
const { delta, state } = await import("../../edition2/panel/score.ts");
check?.();

const evaluate = async (row: Example, entries: Prediction[], model: string) => {
  const { input, first } = row;
  const { result } = await resolveBudget(row, model === "nym" ? "nym" : "original", entries);
  verifyEdits(input, result);
  const covered = new Uint8Array(input.length);
  for (const e of result.replacements) covered.fill(1, e.sourceStart, e.sourceEnd);
  const mask = ({ start, end }: Range) =>
    [...input.slice(start, end).matchAll(/[\p{L}\p{N}]/gu)]
      .map((m) => {
        const i = start + m.index;
        return covered.subarray(i, i + m[0].length).includes(0) ? "0" : "1";
      })
      .join("");
  const lines = result.output.split("\n");
  const remoteLine = lines.length === 2 ? lines[first === "local" ? 1 : 0] : null;
  const lineClean =
    lines.length === 2 &&
    lines[first === "local" ? 0 : 1] === input.slice(row.line.start, row.line.end);
  return {
    hash: digest(result),
    edits: result.replacements,
    output: result.output,
    remoteLine,
    lineClean,
    local: mask(row.local),
    remote: mask(row.remote),
  };
};
type Trial = Awaited<ReturnType<typeof evaluate>>;
const settings = (row: Example, removed: Range): Intervention => ({
  input: row.input,
  control: row.line,
  removed,
  crossing: false,
  withhold: false,
  restore: false,
  excluded: 0,
});
interface Context {
  row: Example;
  model: string;
  entries: Prediction[];
  base: Trial;
}
const identify = ({ row, model }: Context) => {
  const { id, role, relation, first } = row;
  return { model, id, role, relation, first };
};

const candidate = async (ctx: Context, keyed: boolean) => {
  const { row, model, entries, base } = ctx;
  const regions = select(row.input, keyed);
  const options = { ...settings(row, row.line), restoreRegions: regions };
  const trial = await intervene(options, () => evaluate(row, entries, model));
  const remote = delta(base.remote, trial.remote),
    local = delta(base.local, trial.local);
  assert(!remote.gained && !local.gained);
  let remapped = 0;
  for (const edit of trial.edits) {
    const same = base.edits.find(
      (e) => e.sourceStart === edit.sourceStart && e.sourceEnd === edit.sourceEnd,
    );
    assert(same);
    if (edit.fake !== same.fake) remapped++;
  }
  return {
    ...identify(ctx),
    selector: keyed ? "keys" : "quotes",
    regions: regions.length,
    removed: base.edits.length - trial.edits.length,
    remapped,
    changed: +(base.output !== trial.output),
    localBefore: base.local,
    localLost: local.lost,
    remoteBefore: base.remote,
    remoteLost: remote.lost,
    lineRestored: +(!base.lineClean && trial.lineClean),
    sameRemote: +(base.remoteLine !== null && trial.remoteLine === base.remoteLine),
  };
};

const attribution = async (ctx: Context, entry: Prediction, after: Trial) => {
  const { row, model, entries, base } = ctx;
  const run = () => evaluate(row, entries, model);
  const withhold = { ...settings(row, entry), withhold: true };
  const restore = { ...settings(row, entry), restore: true };
  const blocked = await intervene(withhold, run);
  const oracle = await intervene(restore, run);
  const same = base.remoteLine !== null && oracle.remoteLine === base.remoteLine;
  return {
    ...identify(ctx),
    start: entry.start,
    end: entry.end,
    withheld: withhold.excluded,
    crossing: +(withhold.crossing || restore.crossing),
    sameLossMask: +(blocked.remote === after.remote),
    withheldLoss: delta(base.remote, blocked.remote).lost,
    oracleClean: +oracle.lineClean,
    oracleSameLine: +same,
    oracleLoss: delta(base.remote, oracle.remote).lost,
  };
};

const deletions: object[] = [],
  mechanism: object[] = [],
  selectors: object[] = [],
  documents: object[] = [];
const remove = async (ctx: Context) => {
  const { row, model, base, entries } = ctx;
  const crossed = entries.some((e) => overlaps(e, row.line) && !inside(e, row.line));
  const eligible = crossed ? [] : entries.filter((e) => inside(e, row.line));
  documents.push({
    ...identify(ctx),
    crossed: +crossed,
    eligible: eligible.length,
    baseline: base.remote,
  });
  for (const entry of eligible) {
    const trial = await evaluate(
      row,
      entries.filter((e) => e !== entry),
      model,
    );
    const change = delta(base.remote, trial.remote);
    const repair = delta(base.local, trial.local);
    deletions.push({
      ...identify(ctx),
      start: entry.start,
      end: entry.end,
      label: +overlaps(entry, row.local),
      atRisk: +(state(base.remote) > 0),
      changed: +(base.output !== trial.output),
      cleaner: +(repair.lost > repair.gained),
      restored: +(!base.lineClean && trial.lineClean),
      before: base.remote,
      after: trial.remote,
      ...change,
    });
    if (!change.lost) continue;
    mechanism.push(await attribution(ctx, entry, trial));
    if (process.env["SHOW_WITNESSES"])
      console.log(model, row.id, row.relation, row.first, row.input, base.output, trial.output);
  }
};

const rows = panel().flatMap(expand);
const reference = [];
for (const model of ["gliner", "demo", "nym"]) {
  const batch = JSON.parse(readFileSync(dir + "/" + model + ".json", "utf8")) as {
    model: string;
    hash: string;
    corpus: string;
    data: Prediction[][];
  };
  assert.equal(batch.corpus, digest(rows));
  assert.equal(batch.model, model);
  assert.equal(batch.hash, digest(batch.data));
  assert.equal(batch.data.length, rows.length);
  const outputs = [];
  for (const [i, row] of rows.entries()) {
    const entries = batch.data[i]!;
    const base = await evaluate(row, entries, model);
    outputs.push(base.hash);
    if (mode === "reference") continue;
    const ctx = { model, row, entries, base };
    if (row.role === "technical") await remove(ctx);
    for (const keyed of [false, true]) selectors.push(await candidate(ctx, keyed));
    assert.equal(base.hash, (await evaluate(row, entries, model)).hash);
  }
  reference.push({
    model,
    rows: rows.length,
    corpus: batch.corpus,
    proposals: batch.hash,
    outputs: digest(outputs),
  });
}
const path = out + "/reference.json";
if (mode === "reference")
  writeFileSync(path, JSON.stringify(reference, null, 2) + "\n", { flag: "wx" });
else {
  assert.deepEqual(reference, JSON.parse(readFileSync(path, "utf8")));
  save(out, "documents", documents);
  save(out, "deletions", deletions);
  if (mechanism.length) save(out, "mechanism", mechanism);
  save(out, "selectors", selectors);
  console.log({
    documents: documents.length,
    deletions: deletions.length,
    losses: mechanism.length,
    selectors: selectors.length,
  });
}
