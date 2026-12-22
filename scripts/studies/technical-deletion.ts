/// <reference types="node" />
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Span } from "../../src/core/types.ts";
import type { Prediction } from "../climb/evaluate.ts";
import type { BudgetPredictions } from "./budget-capture.ts";
import { install, intervene } from "./repeat-intervention.ts";
import { remoteCases } from "./remote-cases.ts";

const [file, suite, out] = process.argv.slice(2);
assert(file && suite && out);
const verify = install();
const { inputs, verifyEdits } = await import("../edition2/application.ts");
const { digest } = await import("../climb/score.ts");
const { resolveBudget, save } = await import("./budget-replay.ts");
verify();

type Range = Pick<Span, "start" | "end">;
type Track = "original" | "nym" | "aligned";
interface Example {
  input: string;
  positions: Range[];
  controls: Range[];
  index: number;
  group: string;
  track: Track;
  entries: Prediction[];
}
const load = <T>(rows: unknown[]) => {
  const batch = JSON.parse(readFileSync(file!, "utf8")) as {
    data: T[];
    corpus: string;
    hash: string;
    suite?: string;
  };
  assert.equal(batch.corpus, digest(rows));
  assert.equal(batch.data.length, rows.length);
  assert.equal(batch.hash, digest(batch.data));
  if (suite !== "public") assert.equal(batch.suite ?? "collisions", suite);
  return batch.data;
};
const publicRows = () => {
  const rows = inputs().panel.flatMap(({ view, rows }) =>
    rows.map((row, i) => ({ ...row, id: view + "/" + i, view })),
  );
  const data = load<BudgetPredictions>(rows);
  return rows.flatMap((r, i) => {
    if (r.side !== "positive") return [];
    const positions = r.marks
      .filter((m) => m.role !== "tech" && !m.ambiguous)
      .flatMap((m) =>
        [...r.input.slice(m.start, m.end).matchAll(/[\p{L}\p{N}]/gu)].map((match) => ({
          start: m.start + match.index,
          end: m.start + match.index + match[0].length,
        })),
      );
    const controls = r.marks.filter((m) => m.role === "tech");
    assert.equal(i % 2, 0);
    return (["original", "aligned", "nym"] as const).map((track) => ({
      track,
      group: r.view,
      index: (i % 192) / 2,
      input: r.input,
      positions,
      controls,
      entries: data[i]![track],
    }));
  });
};
const collisions = (): Example[] => {
  assert(suite === "collisions" || suite === "nym" || suite === "demo");
  const rows = remoteCases();
  const data = load<Prediction[]>(rows);
  return rows.map((r, index) => {
    const mark = r.gold[0]!;
    const positions = Array.from({ length: mark.end - mark.start }, (_, i) => ({
      start: mark.start + i,
      end: mark.start + i + 1,
    }));
    return {
      track: suite === "nym" ? "nym" : "original",
      group: r.id.split("/")[3]!,
      index,
      input: r.input,
      controls: r.controls,
      positions,
      entries: data[index]!,
    };
  });
};
const counters = () => ({
  documents: 0,
  regions: 0,
  crossed: 0,
  eligible: 0,
  singles: 0,
  atRisk: 0,
  changed: 0,
  cleaner: 0,
  lost: 0,
  gained: 0,
  lossDocuments: 0,
  remote: 0,
  pairs: 0,
  pairsAtRisk: 0,
  pairsChanged: 0,
  pairsCleaner: 0,
  pairsLost: 0,
  jointOnly: 0,
  jointDocuments: 0,
  strict: 0,
  strictDocuments: 0,
});
type Counts = ReturnType<typeof counters>;
const totals = new Map<string, Counts>(),
  eligible = new Map<string, Set<number>>();
const evaluate = async (row: Example, skip: number[]) => {
  const { input, track, positions, entries } = row;
  const chosen = entries.filter((_, i) => !skip.includes(i));
  const observed: Span[] = [];
  const empty = { start: 0, end: 0 };
  const { result } = await intervene(
    {
      input,
      control: empty,
      removed: empty,
      crossing: false,
      withhold: false,
      restore: false,
      excluded: 0,
      observed,
    },
    () => resolveBudget(row, track, chosen),
  );
  verifyEdits(input, result);
  const bits = new Uint8Array(input.length);
  for (const edit of result.replacements) bits.fill(1, edit.sourceStart, edit.sourceEnd);
  const protectedAt = positions.map((p) => !bits.subarray(p.start, p.end).includes(0));
  return { observed, output: digest(result.output), full: digest(result), protectedAt, bits };
};
type Trial = Awaited<ReturnType<typeof evaluate>>;
const overlaps = (a: Range, b: Range) => a.start < b.end && a.end > b.start;
const damage = (t: Trial, r: Range) => t.bits.subarray(r.start, r.end).reduce((a, b) => a + b, 0);
const run = async (row: Example, c: Counts) => {
  const { input, entries, positions, controls } = row;
  c.documents++;
  const eligible = controls.flatMap((control) => {
    c.regions++;
    const inside = entries.flatMap((e, i) =>
      e.start >= control.start && e.end <= control.end ? [i] : [],
    );
    if (entries.some((e, i) => overlaps(e, control) && !inside.includes(i))) {
      c.crossed++;
      return [];
    }
    return inside.length ? [{ control, inside }] : [];
  });
  if (!eligible.length) return false;
  c.eligible++;
  const original = await evaluate(row, []);
  const prior = original.protectedAt;
  const risk = prior.includes(true);
  const losses = c.lost,
    joints = c.jointOnly,
    strict = c.strict;
  for (const { control, inside } of eligible) {
    const one = new Map<number, Trial>();
    const loss = (trial: Trial) =>
      prior.flatMap((on, k) => (on && !trial.protectedAt[k] ? [k] : []));
    for (const i of inside) {
      const trial = await evaluate(row, [i]);
      one.set(i, trial);
      c.singles++;
      c.atRisk += Number(risk);
      c.changed += Number(trial.output !== original.output);
      c.cleaner += Number(damage(trial, control) < damage(original, control));
      c.lost += Number(loss(trial).length > 0);
      c.gained += Number(prior.some((on, k) => !on && trial.protectedAt[k]));
      const entry = entries[i]!;
      const separated = (p: Range) =>
        input.slice(Math.min(p.end, entry.end), Math.max(p.start, entry.start)).includes("\n");
      c.remote += Number(loss(trial).some((k) => separated(positions[k]!)));
    }
    for (const [a, i] of inside.entries())
      for (const j of inside.slice(a + 1)) {
        const both = await evaluate(row, [i, j]);
        const x = one.get(i)!,
          y = one.get(j)!;
        c.pairs++;
        c.pairsAtRisk += Number(risk);
        c.pairsChanged += Number(both.output !== original.output);
        c.pairsCleaner += Number(damage(both, control) < damage(original, control));
        const lost = loss(both);
        c.pairsLost += Number(lost.length > 0);
        const joint = lost.filter((k) => x.protectedAt[k] && y.protectedAt[k]);
        if (!joint.length) continue;
        c.jointOnly++;
        c.strict += Number(!loss(x).length && !loss(y).length);
        const signature = (trial: Trial) =>
          trial.observed
            .filter((s) => overlaps(s, control))
            .map((s) => [s.start, s.end, s.source, s.detector].join("/"))
            .join("|");
        for (const [k, single] of [
          [i, x],
          [j, y],
        ] as const) {
          const restored = await evaluate(row, [k]);
          assert.equal(restored.full, single.full);
          assert(joint.every((unit) => restored.protectedAt[unit]));
        }
        console.error(
          row.track,
          row.group,
          row.index,
          i,
          j,
          joint.length,
          [original, x, y, both].map(signature),
        );
      }
  }
  assert.equal((await evaluate(row, [])).full, original.full);
  c.lossDocuments += Number(c.lost > losses);
  c.jointDocuments += Number(c.jointOnly > joints);
  c.strictDocuments += Number(c.strict > strict);
  return true;
};
for (const row of suite === "public" ? publicRows() : collisions()) {
  const track = suite === "demo" ? "demo" : row.track;
  const key = track + "," + row.group;
  const c = totals.get(key) ?? counters();
  const ids = eligible.get(track) ?? new Set<number>();
  if (await run(row, c)) ids.add(row.index);
  eligible.set(track, ids);
  totals.set(key, c);
}
save(
  out,
  "deletions-" + suite,
  [...totals].map(([key, c]) => {
    const [track, group] = key.split(",");
    return { track, group, ...c, distinctEligibleAcrossGroups: eligible.get(track!)!.size };
  }),
);
