import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { ScrubResult } from "../../../src/core/types.ts";
import { digest } from "../../climb/score.ts";
import type { Prediction } from "../../climb/evaluate.ts";
import { inputs, verifyEdits } from "../../edition2/application.ts";
import { readPanel } from "../../edition2/panel/input.ts";
import type { BudgetPredictions } from "../budget-capture.ts";
import { save } from "../budget-replay.ts";
import { expand, panel, inside, overlaps, type Range } from "./incidents.ts";
import { resolveConfig } from "../../../src/core/config.ts";
import userConfig from "../../../leshy.config.ts";
import { scrub } from "../../../src/core/engine.ts";
import { restore } from "../../climb/evaluate.ts";

type Edit = Pick<
  ScrubResult["replacements"][number],
  "sourceStart" | "sourceEnd" | "type" | "fake"
>;
const range = (e: Edit) => ({ start: e.sourceStart, end: e.sourceEnd });
const same = (e: Edit, f: Edit) =>
  e.sourceStart === f.sourceStart &&
  e.sourceEnd === f.sourceEnd &&
  e.type === f.type &&
  e.fake === f.fake;
const positions = (text: string, start = 0) =>
  Array.from(text.matchAll(/[\p{L}\p{N}]/gu), (m) => ({
    start: start + m.index,
    end: start + m.index + m[0].length,
  }));
export const review = (input: string, before: Edit[], after: Edit[], value: string) => {
  const direct: Range[] = [],
    changed: Range[] = [],
    released: Range[] = [];
  for (const edit of before) {
    const span = range(edit);
    const text = input.slice(span.start, span.end);
    if (text === value) {
      direct.push(span);
      continue;
    }
    if (after.some((e) => same(edit, e))) continue;
    changed.push(span);
    if (positions(text, span.start).some((p) => !after.some((e) => inside(p, range(e)))))
      released.push(span);
  }
  assert(direct.length);
  return { direct, changed, released };
};

const literalAt = (input: string, value: string, p: Range) => {
  const start = input.lastIndexOf(value, p.start);
  return start !== -1 && p.end <= start + value.length;
};
const score = (input: string, gold: Range[], before: Edit[], after: Edit[], value: string) => {
  const { direct, changed, released } = review(input, before, after, value);
  const flags = new Set<Range>();
  let directLoss = 0,
    otherLoss = 0,
    outsideLiteral = 0;
  const coverage = (edits: Edit[]) => {
    const bits = new Uint8Array(input.length);
    for (const e of edits) bits.fill(1, e.sourceStart, e.sourceEnd);
    return (p: Range) => !bits.subarray(p.start, p.end).includes(0);
  };
  const old = coverage(before),
    current = coverage(after);
  for (const p of positions(input)) {
    if (!old(p) || current(p)) continue;
    const annotated = gold.some((g) => inside(p, g));
    if (direct.some((d) => inside(p, d))) {
      if (annotated) directLoss++;
      continue;
    }
    const flag = released.find((f) => inside(p, f));
    assert(flag);
    flags.add(flag);
    if (annotated) {
      otherLoss++;
      if (!literalAt(input, value, p)) outsideLiteral++;
    }
  }
  assert.equal(flags.size, released.length);
  return {
    direct: direct.length,
    changed: changed.length,
    released: released.length,
    strings: new Set(released.map((r) => input.slice(r.start, r.end))).size,
    directLoss,
    otherLoss,
    outsideLiteral,
  };
};
const read = <T>(path: string, rows: unknown[]) => {
  const batch = JSON.parse(readFileSync(path, "utf8")) as {
    data: T[];
    corpus: string;
    hash: string;
  };
  assert.equal(batch.corpus, digest(rows));
  assert.equal(batch.hash, digest(batch.data));
  assert.equal(batch.data.length, rows.length);
  return batch.data;
};
const runner = (input: string, entries: Prediction[]) => async (keep: string[]) => {
  const result = await scrub(input, {
    config: resolveConfig(userConfig, { keep }),
    semantic: async () => restore(input, entries),
  });
  verifyEdits(input, result);
  return result;
};
const collisions = async (dir: string) => {
  const rows = panel().flatMap(expand);
  const predictions = read<Prediction[]>(dir + "/gliner.json", rows);
  const batch = JSON.parse(readFileSync(dir + "/keep.json", "utf8")) as {
    requests: { index: number; label: string; baseline: string; kept: string }[];
  };
  const results = [];
  for (const { index, label, baseline, kept } of batch.requests) {
    const { input, remote, relation, id, first } = rows[index]!;
    const run = runner(input, predictions[index]!);
    const before = await run([]),
      after = await run([label]);
    assert.equal(digest(before), baseline);
    assert.equal(digest(after), kept);
    results.push({
      id,
      relation,
      first,
      index,
      ...score(input, [remote], before.replacements, after.replacements, label),
    });
  }
  return results;
};
const benchmark = async (file: string) => {
  const { incidents } = readPanel();
  const rows = inputs().panel.flatMap(({ view, rows }) =>
    rows.map((r, i) => ({ ...r, id: view + "/" + i, view })),
  );
  const predictions = read<BudgetPredictions>(file, rows);
  const results = [];
  for (const [index, row] of rows.entries()) {
    const { input, view, side, marks } = row;
    const id = incidents[Math.floor((index % 192) / 2)]!.id;
    const run = runner(input, predictions[index]!.original);
    const before = await run([]);
    const value = (e: Edit) => input.slice(e.sourceStart, e.sourceEnd);
    const gold = marks.filter((m) => m.role !== "tech" && !m.ambiguous);
    const selections = new Set(before.replacements.map(value));
    for (const label of selections) {
      const after = await run([label]);
      const old = before.replacements.filter((e) => value(e) === label);
      const technical = old.some((e) =>
        marks.some((m) => m.role === "tech" && inside(range(e), m)),
      );
      const sensitive = old.some((e) =>
        marks.some((m) => m.role !== "tech" && overlaps(range(e), m)),
      );
      const metrics = score(input, gold, before.replacements, after.replacements, label);
      results.push({
        id,
        view,
        side,
        index,
        start: old[0]!.sourceStart,
        technical: +technical,
        sensitive: +sensitive,
        ...metrics,
        before: digest(before),
        after: digest(after),
      });
      if (process.env["SHOW_WITNESSES"] && metrics.released)
        console.log(
          id,
          view,
          side,
          JSON.stringify({ input, label, before: before.output, after: after.output }),
        );
    }
  }
  return results;
};
if (import.meta.main) {
  const [dir, file, out] = process.argv.slice(2);
  assert(dir && file && out);
  save(out, "review", await collisions(dir));
  save(out, "review-public", await benchmark(file));
}
