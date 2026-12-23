import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Prediction } from "../../climb/evaluate.ts";
import type { ScrubResult, Replacement } from "../../../src/core/types.ts";
import { install, trace } from "../transfer/boundary-hook.ts";
import { panel, expand, overlaps, type Range } from "../transfer/incidents.ts";
import { installEquality, enforce } from "./equality.ts";
import { json, table } from "./tables.ts";

const [dir, file, out, mode, work] = process.argv.slice(2);
assert(dir && file && out && (mode === "scope" || mode === "reset"));
if (mode === "reset") assert(work);
const check = install();
const checked = installEquality();
const { scrub } = await import("../../../src/core/engine.ts");
const { resolveConfig } = await import("../../../src/core/config.ts");
const { default: config } = await import("../../../leshy.config.ts");
const { restore } = await import("../../climb/evaluate.ts");
const { digest } = await import("../../climb/score.ts");
const { verifyEdits } = await import("../../edition2/application.ts");
const { save } = await import("../budget-replay.ts");
const { application } = await import("./public.ts");
const { reset } = await import("./worker-inputs.ts");
check();
checked();
const items = application(file);
const collisions = panel().flatMap(expand);
const load = (file: string, rows: unknown[]) => {
  const batch = JSON.parse(readFileSync(file, "utf8")) as {
    corpus: string;
    hash: string;
    data: Prediction[][];
  };
  assert.equal(digest(rows), batch.corpus);
  assert.equal(digest(batch.data), batch.hash);
  return batch.data;
};
const model = load(dir + "/gliner.json", collisions);
const suffix =
  mode === "reset"
    ? load(
        work + "/reset.json",
        items.map(({ row }) => ({ input: row.input + reset })),
      )
    : [];
const range = (e: Replacement) => ({ start: e.sourceStart, end: e.sourceEnd });
const bounds = (list: Replacement[]) =>
  list.map((e) => e.sourceStart + "-" + e.sourceEnd).join("|");
const runWith =
  (input: string, entries: Prediction[]) =>
  async (keep: string[], early: Range[] = [], late: Range[] = []) => {
    const { result } = await trace(
      input,
      () =>
        scrub(input, {
          config: resolveConfig(config, { keep }),
          semantic: async () => restore(input, entries),
        }),
      early,
      late,
    );
    verifyEdits(input, result);
    return result;
  };
const overlay = (base: ScrubResult, input: string, targets: Replacement[]) => {
  let text = base.output;
  for (const edit of targets.slice().reverse())
    text =
      text.slice(0, edit.start) +
      input.slice(edit.sourceStart, edit.sourceEnd) +
      text.slice(edit.end);
  return text;
};
const retained = (targets: Replacement[], result: ScrubResult) =>
  targets.some((t) => result.replacements.some((e) => overlaps(range(e), range(t))));
const audit = (input: string, gold: Range[], base: ScrubResult) => {
  const positions = gold.flatMap((g) =>
    Array.from(input.slice(g.start, g.end).matchAll(/[\p{L}\p{N}]/gu), (m) => g.start + m.index),
  );
  const covers = (p: number, e: Replacement) => e.sourceStart <= p && p < e.sourceEnd;
  const protectedBefore = positions.filter((p) => base.replacements.some((e) => covers(p, e)));
  return (result: ScrubResult, targets: Replacement[]) => {
    const lost = protectedBefore.filter((p) => !result.replacements.some((e) => covers(p, e)));
    const direct = lost.filter((p) => targets.some((e) => covers(p, e))).length;
    const other = (r: ScrubResult) =>
      r.replacements
        .filter(
          (e) => !targets.some((t) => t.sourceStart <= e.sourceStart && e.sourceEnd <= t.sourceEnd),
        )
        .map((e) => [e.sourceStart, e.sourceEnd, e.type, e.fake]);
    return {
      direct,
      outside: lost.length - direct,
      incomplete: +retained(targets, result),
      changed: +(digest(other(result)) !== digest(other(base))),
      identical: +(overlay(base, input, targets) === result.output),
    };
  };
};
const trials = [],
  filters = [],
  examples = [];
for (const name of ["keep", "review-public"]) {
  if (mode === "reset" && name === "keep") continue;
  for (const r of table(name)) {
    const index = Number(r.index);
    const local = name === "keep" ? collisions[index] : undefined;
    const pub = items[index]!;
    const input = local?.input ?? pub.row.input;
    const start = local?.local.start ?? Number(r.start);
    const entries = local ? model[index]! : pub.data.original;
    const run = runWith(input, entries);
    enforce("auto");
    const base = await run([]);
    assert.equal(digest(base), local ? r.baseline : r.before);
    const one = base.replacements.find((e) => e.sourceStart === start)!;
    const label = input.slice(start, one.sourceEnd);
    const group = base.replacements.filter(
      (e) => input.slice(e.sourceStart, e.sourceEnd) === label,
    );
    const kept = await run([label]);
    assert.equal(digest(kept), local ? r.kept : r.after);
    const key = { name, index, start, id: r.id };
    if (mode === "scope") {
      const gold = local
        ? [local.remote]
        : pub.row.marks.filter((m) => m.role !== "tech" && !m.ambiguous);
      const score = audit(input, gold, base);
      const early = await run([label], group.map(range));
      const late = await run([], [], group.map(range));
      const single = group.length === 1 ? late : await run([], [], [range(one)]);
      enforce("on");
      const finalCheck = await run([label]);
      for (const [arm, result] of [
        ["keep", kept],
        ["early", early],
        ["late", late],
        ["single", single],
        ["equality", finalCheck],
      ] as const) {
        trials.push({ ...key, arm, ...score(result, arm === "single" ? [one] : group) });
      }
      continue;
    }
    for (const source of ["original", "held", "fresh"]) {
      const text = source === "original" ? input : input + reset;
      const execute = runWith(text, source === "fresh" ? suffix[index]! : entries);
      enforce("auto");
      const initial = source === "original" ? base : await execute([]);
      const selected = initial.replacements.filter(
        (e) => text.slice(e.sourceStart, e.sourceEnd) === label,
      );
      const sameSelection = bounds(selected) === bounds(group);
      const sameBaseline = bounds(initial.replacements) === bounds(base.replacements);
      const normal = source === "original" ? kept : await execute([label]);
      enforce("off");
      const off = await execute([label]);
      enforce("on");
      const on = await execute([label]);
      const stats = {
        ...key,
        source,
        sameSelection: +sameSelection,
        sameBaseline: +sameBaseline,
        normal: +retained(group, normal),
        off: +retained(group, off),
        on: +retained(group, on),
      };
      filters.push(stats);
      if ((index === 1 && start === 16) || (index === 938 && [1250, 1284].includes(start)))
        examples.push({
          stats,
          text,
          label,
          base: initial.output,
          normal: normal.output,
          off: off.output,
          on: on.output,
        });
    }
  }
}
if (mode === "scope") save(out, "scopes", trials);
else {
  save(out, "filter", filters);
  json(out, "filter-examples", examples);
}
