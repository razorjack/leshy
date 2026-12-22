import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Prediction } from "../../climb/evaluate.ts";
import type { BudgetPredictions } from "../budget-capture.ts";
import type { ScrubResult } from "../../../src/core/types.ts";
import { expand, panel, mask, inside, type Range } from "./incidents.ts";
import { install, trace } from "./boundary-hook.ts";

const [dir, file, out] = process.argv.slice(2);
assert(dir && file && out);
const check = install();
const { scrub } = await import("../../../src/core/engine.ts");
const { resolveConfig } = await import("../../../src/core/config.ts");
const { default: config } = await import("../../../leshy.config.ts");
const { restore } = await import("../../climb/evaluate.ts");
const { digest } = await import("../../climb/score.ts");
const { inputs, verifyEdits } = await import("../../edition2/application.ts");
const { save } = await import("../budget-replay.ts");
const { delta } = await import("../../edition2/panel/score.ts");
check();

const read = <T>(path: string, rows: unknown[]) => {
  const batch = JSON.parse(readFileSync(path, "utf8")) as {
    data: T[];
    corpus: string;
    hash: string;
  };
  assert.equal(batch.corpus, digest(rows));
  assert.equal(batch.hash, digest(batch.data));
  return batch.data;
};
const collisions = panel().flatMap(expand);
const gliner = read<Prediction[]>(dir + "/gliner.json", collisions);
const publicRows = inputs().panel.flatMap(({ view, rows }) =>
  rows.map((r, i) => ({ ...r, id: view + "/" + i, view })),
);
const data = read<BudgetPredictions>(file, publicRows);
const matches = (region: Range, edits: Range[]) =>
  edits.some((e) => region.start === e.start && region.end === e.end);
const groups = (r: ScrubResult) =>
  r.replacements.map(({ sourceStart: start, sourceEnd: end, type, fake }) => ({
    start,
    end,
    type,
    fake,
  }));
const measure = (input: string, gold: Range[], before: ScrubResult, selected: Range[]) => {
  const outside = (r: Range) => !matches(r, selected);
  const prior = groups(before).filter(outside);
  const coverage = (result: ScrubResult) => gold.map((g) => mask(input, g, result)).join("");
  const withoutSelected = {
    ...before,
    replacements: before.replacements.filter((e) =>
      outside({ start: e.sourceStart, end: e.sourceEnd }),
    ),
  };
  const old = coverage(withoutSelected);
  return (result: ScrubResult) => {
    const changes = groups(result);
    const remaining = selected.reduce(
      (sum, r) =>
        sum +
        changes.reduce(
          (n, e) => n + Math.max(0, Math.min(e.end, r.end) - Math.max(e.start, r.start)),
          0,
        ),
      0,
    );
    const others = changes.filter((e) => !selected.some((r) => inside(e, r)));
    return {
      remaining,
      changed: +(digest(prior) !== digest(others)),
      lost: delta(old, coverage(result)).lost,
    };
  };
};
const requests = (name: string) => {
  const [header, ...lines] = readFileSync(out + "/" + name + ".csv", "utf8")
    .trimEnd()
    .split("\n");
  const keys = header!.split(",");
  return lines.map((line) => {
    const values = line.split(",");
    assert.equal(values.length, keys.length);
    return Object.fromEntries(keys.map((k, i) => [k, values[i]!]));
  });
};
const rows = [];
for (const name of ["keep", "review-public"]) {
  for (const r of requests(name)) {
    const index = Number(r.index);
    const local = name === "keep" ? collisions[index] : undefined;
    const pub = publicRows[index]!;
    const input = local?.input ?? pub.input;
    const start = local?.local.start ?? Number(r.start);
    const gold = local
      ? [local.remote]
      : pub.marks.filter((m) => m.role !== "tech" && !m.ambiguous);
    const entries = local ? gliner[index]! : data[index]!.original;
    const run = async (keep: string[], early: Range[] = [], late: Range[] = []) => {
      const value = await trace(
        input,
        () =>
          scrub(input, {
            config: resolveConfig(config, { keep }),
            semantic: async () => restore(input, entries),
          }),
        early,
        late,
      );
      verifyEdits(input, value.result);
      return value;
    };
    const { result: base, state } = await run([]);
    assert.equal(digest(base), local ? r.baseline : r.before);
    const original = groups(base);
    const label = input.slice(start, original.find((e) => e.start === start)!.end);
    const selected = original
      .filter((e) => input.slice(e.start, e.end) === label)
      .map(({ start, end }) => ({ start, end }));
    const { result: kept } = await run([label]);
    assert.equal(digest(kept), local ? r.kept : r.after);
    const early = await run([label], selected);
    const late = await run([], [], selected);
    const test = measure(input, gold, base, selected);
    const k = test(kept),
      a = test(early.result),
      b = test(late.result);
    const count = (spans: Range[]) => selected.filter((s) => matches(s, spans)).length;
    const additional = original.filter(
      (e) => !matches(e, selected) && input.slice(e.start, e.end).includes(label),
    );
    const stillCovered = (result: ScrubResult) =>
      additional.filter((e) => matches(e, groups(result))).length;
    rows.push({
      name,
      id: r.id,
      index,
      start,
      selected: selected.length,
      length: selected.reduce((n, s) => n + s.end - s.start, 0),
      candidates: count(state.candidates),
      merged: count(state.merged),
      settled: count(state.settled),
      unchanged: +(digest(kept) === digest(base)),
      kept: k.remaining,
      early: a.remaining,
      late: b.remaining,
      changed: k.changed,
      earlyChanged: a.changed,
      lateChanged: b.changed,
      lost: k.lost,
      earlyLost: a.lost,
      lateLost: b.lost,
      containing: additional.length,
      sameBounds: stillCovered(kept),
      lateSameBounds: stillCovered(late.result),
      earlyOutput: digest(early.result),
      lateOutput: digest(late.result),
    });
    if (k.remaining && process.env["SHOW_WITNESSES"])
      console.log(index, start, JSON.stringify(label), k.remaining, selected.length);
  }
}
save(out, "boundary", rows);
