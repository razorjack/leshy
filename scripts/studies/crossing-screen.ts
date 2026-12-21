/// <reference types="node" />
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { resolveConfig } from "../../src/core/config.ts";
import { detect, scrub } from "../../src/core/engine.ts";
import type { Span } from "../../src/core/types.ts";
import type { Case } from "../climb/data.ts";
import { restore, type Prediction } from "../climb/evaluate.ts";
import { digest } from "../climb/score.ts";
import { boundaryCases } from "./boundary-capture.ts";
import { boundaryRenderer } from "./boundary-screen.ts";
import { tokenizer } from "./coordinate-capture.ts";
import { coverageDelta } from "./coverage-delta.ts";
import { repeatCases } from "./crossing-repeat.ts";
import { crossingCases } from "./crossing-cases.ts";
import { displaySeparators } from "./crossing-display.ts";
import { alternatives, policies, type Policy } from "./crossing-policy.ts";
import { diagnostic, slotMap, traceMention } from "./crossing-trace.ts";
import { extensionCases } from "./extension-cases.ts";
import { compare, observe } from "./extension-measures.ts";
import { salts } from "./extension-replay.ts";

interface Entry {
  suite?: string;
  i: number;
  input: string;
  original: Prediction[];
  aligned: Prediction[];
}
const [source, prefix, ...suites] = process.argv.slice(2);
assert(source && prefix && suites.length);
const entries: Entry[] = readFileSync(source, "utf8")
  .trim()
  .split("\n")
  .map((line) => JSON.parse(line));
if (!entries[0]?.suite) assert.equal(suites.length, 1);
const rowsFor = (suite: string) => {
  if (suite === "repeat") return repeatCases();
  if (suite === "reset") return crossingCases();
  if (suite.startsWith("names-")) return extensionCases(suite.slice(6));
  return boundaryCases(suite);
};
const settings = salts.map((salt) => resolveConfig({ salt }));
const config = settings[0]!;
const render = await boundaryRenderer();
const totals = () => ({
  docs: 0,
  clean: 0,
  changed: 0,
  ranges: 0,
  changedFake: 0,
  completedPerson: 0,
  otherRole: 0,
  partial: 0,
  repaired: 0,
  unsafe: 0,
  afterUnsafe: 0,
  newUnsafe: 0,
  newWhole: 0,
  newDesktopWhole: 0,
  newLiteral: 0,
  newAlarm: 0,
  lost: 0,
  gained: 0,
  restored: 0,
  damaged: 0,
  damagedControls: 0,
  damagedPositives: 0,
  churn: 0,
  styleFailure: 0,
  newInvalid: 0,
  newConflict: 0,
  newRepeat: 0,
  suggestions: 0,
  useful: 0,
  controlSuggestions: 0,
  mixedSuggestions: 0,
});
type Counts = ReturnType<typeof totals>;
const add = (sum: Counts, metrics: Counts) => {
  for (const key of Object.keys(sum) as (keyof Counts)[]) sum[key] += metrics[key];
};
type Audit = ReturnType<typeof observe>;
const metrics = (row: Case, a: Audit, b: Audit, old: Span[], next: Span[]) => {
  const c = compare(row, a, b);
  const delta = coverageDelta(row, a.result.replacements, b.result.replacements);
  const stats = {
    ...totals(),
    ...c,
    restored: delta.visibleRestored,
    damagedPositives: +(row.gold.length > 0 && c.damaged > 0),
  };
  for (const [i, s] of next.entries()) {
    const hit = old[i]!;
    if (s === hit) continue;
    stats.ranges++;
    const find = (r: Audit, h: Span) =>
      r.result.replacements.find((v) => v.sourceStart === h.start && v.sourceEnd === h.end);
    const before = find(a, hit),
      after = find(b, s);
    assert(before && after);
    if (before.fake !== after.fake) stats.changedFake++;
    if (s.end <= hit.end) continue;
    stats.suggestions++;
    if (!row.gold.length) stats.controlSuggestions++;
    const marked = row.gold.some((m) => m.start < s.end && m.end > hit.end);
    const unmarked = Array.from({ length: s.end - hit.end }, (_, j) => hit.end + j).some(
      (pos) => !row.gold.some((m) => m.start <= pos && pos < m.end),
    );
    if (marked) stats.useful++;
    if (marked && unmarked) stats.mixedSuggestions++;
    if (row.gold.some((m) => m.start === s.start && m.end === s.end && m.type === "person"))
      stats.completedPerson++;
    if (row.gold.some((m) => m.start === s.start && m.end === s.end && m.type !== "person"))
      stats.otherRole++;
  }
  return stats;
};
const seen = new Map<string, boolean>();
const emits = (word: string) => {
  if (!seen.has(word)) seen.set(word, tokenizer.encode(word).length > 0);
  return seen.get(word)!;
};
const traceRows = ["suite,format," + Object.keys(diagnostic()).join(",")];
const scoreRows = ["suite,format,salt,policy," + Object.keys(totals()).join(",")];
const group = () => ({
  trace: diagnostic(),
  counts: settings.map(() => new Map(policies.map((p) => [p, totals()]))),
});
const changedRows = [
  "suite,index,policy,salt,ranges,changedFake,repaired,lost,gained,restored,damaged,control,before,after",
];
for (const suite of suites) {
  const rows = rowsFor(suite);
  const records = entries.filter((e) => !e.suite || e.suite === suite);
  assert.equal(rows.length, records.length);
  const groups = new Map<string, ReturnType<typeof group>>([["all", group()]]);
  for (const [i, row] of rows.entries()) {
    const entry = records[i]!;
    const input = row.input;
    assert.equal(entry.i, i);
    assert.equal(entry.input, digest(input));
    const original = restore(input, entry.original),
      aligned = restore(input, entry.aligned);
    const semantic = async () => original;
    const old = await detect(input, { config, semantic });
    const options = alternatives(input, old, original, aligned);
    const active = new Set<Policy>();
    for (const [p, next] of options) if (next.some((s, j) => s !== old[j])) active.add(p);
    const baseline = await render(input, old);
    if (active.size || i % 97 === 0)
      assert.deepEqual(baseline, await scrub(input, { config, semantic }));
    const base = observe(row, baseline);
    const keys = ["all"];
    if (suite === "reset" || suite === "repeat") keys.push(row.format);
    const slot = row.gold.some((m) => m.type === "person") ? slotMap(input, emits) : undefined;
    for (const key of keys) {
      if (!groups.has(key)) groups.set(key, group());
      const t = groups.get(key)!.trace;
      t.docs++;
      for (const [j, m] of row.gold.entries())
        if (m.type === "person")
          traceMention(t, m, {
            original,
            aligned,
            old,
            input,
            slot,
            partial: base.readings[j]!.partial,
          });
    }
    for (const [salt, setting] of settings.entries()) {
      const a = salt === 0 ? base : observe(row, await render(input, old, setting));
      const unchanged = metrics(row, a, a, old, old);
      const variants = new Map<string, Audit>();
      for (const [policy, next] of options) {
        let values = unchanged;
        if (active.has(policy)) {
          let end = 0;
          for (const span of next) {
            assert(
              span.start >= end &&
                span.end > span.start &&
                span.text === input.slice(span.start, span.end),
            );
            end = span.end;
          }
          if (policy === "display") {
            variants.set(
              "display",
              observe(row, displaySeparators(input, a.result, next, setting.keep)),
            );
          }
          const key = policy === "display" ? "display" : digest(next);
          if (!variants.has(key))
            variants.set(key, observe(row, await render(input, next, setting)));
          const b = variants.get(key)!;
          values = metrics(row, a, b, old, next);
          const { ranges, changedFake, repaired, lost, gained, restored, damaged } = values;
          changedRows.push(
            [
              suite,
              i,
              policy,
              salt,
              ranges,
              changedFake,
              repaired,
              lost,
              gained,
              restored,
              damaged,
              +!row.gold.length,
              a.desktop.output,
              b.desktop.output,
            ].join(","),
          );
        }
        for (const key of keys) add(groups.get(key)!.counts[salt]!.get(policy)!, values);
      }
    }
  }
  for (const [key, g] of groups) {
    traceRows.push([suite, key, ...Object.values(g.trace)].join(","));
    for (const [salt, counts] of g.counts.entries())
      for (const [policy, result] of counts)
        scoreRows.push([suite, key, salt, policy, ...Object.values(result)].join(","));
  }
  console.log(suite, rows.length, digest(rows));
}
for (const [suffix, lines] of [
  ["trace", traceRows],
  ["score", scoreRows],
  ["changes", changedRows],
] as const)
  writeFileSync(prefix + "-" + suffix + ".csv", lines.join("\n") + "\n", { flag: "wx" });
