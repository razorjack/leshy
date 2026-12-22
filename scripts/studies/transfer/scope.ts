import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Prediction } from "../../climb/evaluate.ts";
import type { BudgetPredictions } from "../budget-capture.ts";
import type { ScrubResult } from "../../../src/core/types.ts";
import { install, intervene } from "../repeat-intervention.ts";
import { panel, expand, type Range } from "./incidents.ts";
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
const { score, delta } = await import("../../edition2/panel/score.ts");
check();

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
const runner = (input: string, entries: Prediction[], salt: string) => {
  const run = async (keep: string[]) => {
    const result = await scrub(input, {
      config: resolveConfig(config, { salt, keep }),
      semantic: async () => restore(input, entries),
    });
    verifyEdits(input, result);
    return result;
  };
  return run;
};
const same = (e: { sourceStart: number; sourceEnd: number }, r: Range) =>
  e.sourceStart === r.start && e.sourceEnd === r.end;
const signature = (r: ScrubResult) =>
  r.replacements.map(({ sourceStart, sourceEnd, type, fake }) => ({
    sourceStart,
    sourceEnd,
    type,
    fake,
  }));
const salt = resolveConfig(config).salt;
const cases = panel().flatMap(expand);
const entries = read<Prediction[]>(dir + "/gliner.json", cases);
const effects = [];
for (const [index, row] of cases.entries()) {
  if (row.role !== "technical") continue;
  const { input, local, remote, id, relation, first } = row;
  const label = input.slice(local.start, local.end),
    person = input.slice(remote.start, remote.end);
  for (const [seed, s] of [salt, "independent-transfer-second-seed"].entries()) {
    const run = runner(input, entries[index]!, s);
    const base = await run([]);
    if (!base.replacements.some((e) => same(e, local))) continue;
    const kept = await run([label]);
    const scoped = await intervene(
      {
        input,
        control: local,
        removed: local,
        withhold: false,
        restore: false,
        excluded: 0,
        crossing: false,
        restoreRegions: [local],
      },
      () => run([]),
    );
    const others = signature(base).filter((e) => !same(e, local));
    const scope = signature(scoped);
    const unchanged = digest(others) === digest(scope);
    const literal = (r: ScrubResult) => {
      const lines = r.output.split("\n");
      assert.equal(lines.length, 2);
      return +lines[first === "local" ? 1 : 0]!.includes(person);
    };
    const exposed = kept.replacements.every(
      (e) => e.sourceEnd <= remote.start || e.sourceStart >= remote.end,
    );
    effects.push({
      id,
      relation,
      first,
      index,
      seed,
      baseline: digest(base),
      kept: digest(kept),
      scoped: digest(scoped),
      unchanged: +unchanged,
      exposed: +exposed,
      priorLiteral: literal(base),
      keepLiteral: literal(kept),
      scopedLiteral: literal(scoped),
    });
  }
}
save(out, "scope", effects);

const publicRows = inputs().panel.flatMap(({ view, rows }) =>
  rows.map((r, i) => ({ ...r, id: view + "/" + i, view })),
);
const data = read<BudgetPredictions>(file, publicRows);
const records = [];
for (const [i, row] of publicRows.entries()) {
  if (row.side === "clean") continue;
  const { input } = row;
  const run = runner(input, data[i]!.original, salt);
  const base = await run([]);
  const tech = row.marks.filter((m) => m.role === "tech");
  const values = new Set(
    base.replacements
      .filter((e) => tech.some((m) => m.start <= e.sourceStart && m.end >= e.sourceEnd))
      .map((e) => input.slice(e.sourceStart, e.sourceEnd)),
  );
  const measure = (r: ScrubResult) => {
    const { targets, damaged } = score(row, [], r.replacements, r.output);
    const covered = targets
      .filter((t) => !t.ambiguous)
      .map((t) => t.after)
      .join("");
    return { covered, damaged };
  };
  const before = measure(base);
  let trials = 0,
    lost = 0,
    gained = 0,
    cleaner = 0;
  for (const value of values) {
    const after = measure(await run([value]));
    const change = delta(before.covered, after.covered);
    trials++;
    lost += +(change.lost > 0);
    gained += +(change.gained > 0);
    cleaner += +(after.damaged < before.damaged);
  }
  records.push({
    view: row.view,
    index: (i % 192) / 2,
    trials,
    atRisk: before.covered.includes("1") ? trials : 0,
    lost,
    gained,
    cleaner,
  });
}
save(out, "public-keep", records);
