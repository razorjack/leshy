/// <reference types="node" />
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolveConfig } from "../../src/core/config.ts";
import { detect, scrub } from "../../src/core/engine.ts";
import { styles } from "../../src/core/detect/terminal.ts";
import type { Span, ScrubResult } from "../../src/core/types.ts";
import type { Case } from "../climb/data.ts";
import { restore, type Prediction } from "../climb/evaluate.ts";
import { digest } from "../climb/score.ts";
import { boundaryCases } from "./boundary-capture.ts";
import {
  cautiousAddition,
  cautiousPrune,
  combine,
  complete,
  contextualPrune,
  interfacePair,
  extendKnown,
  commandPrune,
  corroborate,
  repeatExtension,
  tailPrune,
  prune,
  reinforce,
  type Vote,
} from "./boundary-policy.ts";
import { coverageDelta } from "./coverage-delta.ts";
import { desktopOutcome } from "./desktop-choice.ts";
import { modelView } from "./style-projection.ts";
import { compareMappings } from "./line-mappings.ts";
import { evidence } from "./transfer-trace.ts";

interface Entry {
  i: number;
  input: string;
  suite?: string;
  original: Prediction[];
  aligned: Prediction[];
  compact?: Prediction[];
  visible?: Prediction[];
}
const config = resolveConfig();
// Isolate the last step so alternate resolutions use the exact production
// generator, collision handling, leftovers and source/output mapping.
const renderer = async () => {
  const root = mkdtempSync(".benchmark/boundary-render-");
  cpSync("src/core", root + "/core", { recursive: true });
  const file = root + "/core/engine.ts";
  const needle = "const spans = await detect(input, context);";
  const source = readFileSync(file, "utf8");
  assert.equal(source.split(needle).length, 2);
  writeFileSync(file, source.replace(needle, "const spans = await context.semantic!(input);"));
  const render: typeof scrub = (await import(pathToFileURL(file).href)).scrub;
  return (input: string, spans: Span[]) => render(input, { config, semantic: async () => spans });
};

const analyze = (row: Case, result: ScrubResult) => {
  const r = desktopOutcome(row, result);
  const ranges = result.replacements.map((x) => ({ start: x.sourceStart, end: x.sourceEnd }));
  const states = row.gold.map((m) => evidence(row.input, m, ranges));
  const excess = coverageDelta(row, [], result.replacements).visibleDamaged;
  return {
    result,
    states,
    whole: states.filter((s) => s === "whole").length,
    partial: states.filter((s) => s === "partial").length,
    unsafe: r.unsafeDocuments,
    desktop: r.whole,
    wholeIndexes: r.wholeIndexes,
    alarm: r.falseAlarms,
    excess,
    mixed: +!!(row.gold.length && excess),
    invalid: +!!(r.errors || r.nested || r.violations),
    style: +(styles(row.input) !== styles(result.output)),
  };
};
type Audit = ReturnType<typeof analyze>;
const changes = (row: Case, a: Audit, b: Audit, aligned: Audit) => {
  const before = a.result.replacements,
    after = b.result.replacements;
  const delta = coverageDelta(row, before, after);
  const mapping = compareMappings(before, after);
  const n = (v: string, w: string) =>
    a.states.filter((s, j) => s === v && b.states[j] === w).length;
  return {
    docs: 1,
    newDesktopWhole: b.wholeIndexes.filter((i) => !a.wholeIndexes.includes(i)).length,
    alignedLossCovered: a.states.filter(
      (v, j) => v !== "whole" && aligned.states[j] === "whole" && b.states[j] === "covered",
    ).length,
    alignedLossPartial: a.states.filter(
      (v, j) => v !== "whole" && aligned.states[j] === "whole" && b.states[j] === "partial",
    ).length,
    fullRecovery: n("whole", "covered"),
    repairedPartial: n("partial", "covered"),
    newRanges: mapping.newRanges,
    expanded: mapping.expanded,
    resegmented: mapping.resegmented,
    clean: +!row.gold.length,
    marks: row.gold.length,
    whole: b.whole,
    partial: b.partial,
    desktop: b.desktop,
    unsafe: b.unsafe,
    alarms: b.alarm,
    mixed: b.mixed,
    excess: b.excess,
    changed: +(a.result.output !== b.result.output),
    newWhole: n("covered", "whole") + n("partial", "whole"),
    clearedWhole: n("whole", "covered") + n("whole", "partial"),
    newUnsafe: +(a.unsafe < b.unsafe),
    clearedUnsafe: +(a.unsafe > b.unsafe),
    newAlarm: +(a.alarm < b.alarm),
    clearedAlarm: +(a.alarm > b.alarm),
    newMixed: +(a.mixed < b.mixed),
    clearedMixed: +(a.mixed > b.mixed),
    lostDocs: +!!delta.lost,
    lost: delta.lost,
    gained: delta.gained,
    damaged: delta.visibleDamaged,
    positiveDamage: row.gold.length ? delta.visibleDamaged : 0,
    controlDamage: row.gold.length ? 0 : delta.visibleDamaged,
    damagedControls: +(!row.gold.length && !!delta.visibleDamaged),
    damagedPositives: +(!!row.gold.length && !!delta.visibleDamaged),
    restored: delta.visibleRestored,
    fixed: mapping.sameRange,
    churn: mapping.sameRangeChanged,
    newInvalid: +(b.invalid > a.invalid),
    invalid: b.invalid,
    styles: b.style,
  };
};
type Counts = ReturnType<typeof changes>;
const main = async () => {
  const [file, out, mode, ...suites] = process.argv.slice(2);
  const frozen = process.env.LESHY_BOUNDARY_FINAL === "1";
  if (!file || !out || !mode || !suites.length)
    throw Error("Expected capture, output, mode and suites");
  const entries: Entry[] = readFileSync(file, "utf8")
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
  const voteBook = new Map<string, Vote[]>();
  if (mode !== "explore") {
    for (const line of readFileSync(mode, "utf8").trim().split("\n")) {
      const { input, votes } = JSON.parse(line);
      voteBook.set(input, votes);
    }
  }
  const results = new Map<string, Counts>();
  const render = await renderer();
  for (const suite of suites) {
    const rows = boundaryCases(suite);
    const batch = entries.filter((e) => e.suite === suite || !e.suite);
    assert.equal(rows.length, batch.length);
    const alignedOutputs: string[] = [];
    for (const [i, row] of rows.entries()) {
      const e = batch[i]!,
        input = row.input;
      assert.equal(e.i, i);
      assert.equal(e.input, digest(input));
      const view = modelView(input);
      const resolved = async (text: string, values: Prediction[]) =>
        detect(text, { config, semantic: async () => restore(text, values) });
      const old = await resolved(input, e.original);
      const same = digest(e.original) === digest(e.aligned);
      const aligned = same ? old : await resolved(input, e.aligned);
      const visible = e.visible ?? batch[i - (i % 3)]!.aligned;
      if (!e.visible) assert.equal(view.text, rows[i - (i % 3)]!.input);
      const projected =
        view.text === input ? aligned : (await resolved(view.text, visible)).map(view.project);
      const arms = new Map<string, Span[]>([
        ["original", old],
        ["aligned", aligned],
        ["visible", projected],
      ]);
      if (mode === "explore") {
        if (e.compact) arms.set("compact", await resolved(input, e.compact));
        for (const [name, spans] of [
          ["aligned", aligned],
          ["visible", projected],
        ] as const) {
          for (const [strategy, t] of [
            ["union", 0],
            ["union", 0.85],
            ["extend", 0],
            ["replace", 0.85],
            ["overlap", 0.85],
          ] as const) {
            arms.set(name + "-" + strategy + "-" + t, combine(input, old, spans, strategy, t));
          }
        }
      } else {
        const rawVotes = voteBook.get(digest(view.text));
        assert(rawVotes, "Missing vote for " + suite + " " + i);
        const votes = rawVotes.map((v) => ({
          ...v,
          ...view.project({
            start: v.start,
            end: v.end,
            score: v.score,
            text: view.text.slice(v.start, v.end),
            detector: "person",
            type: "person",
            source: "semantic",
          }),
        }));
        if (process.env.LESHY_BOUNDARY_FOLLOWUP === "5") {
          arms.delete("visible");
          const original = restore(input, e.original);
          const raw = restore(input, e.aligned);
          const proposals = restore(view.text, visible).map(view.project);
          const filter = (lower: boolean) =>
            corroborate(old, tailPrune(input, old, original, lower), proposals, votes);
          const guarded = filter(true);
          arms.set("veto", filter(false));
          arms.set("guarded", guarded);
          arms.set("guardedKnown", extendKnown(input, guarded, raw));
        } else if (process.env.LESHY_BOUNDARY_FOLLOWUP === "4") {
          arms.delete("visible");
          const original = restore(input, e.original);
          const raw = restore(input, e.aligned);
          const repeated = repeatExtension(input, old, projected);
          const supported = raw.filter((s) =>
            old.some(
              (h) => s.type === h.type && s.score === h.score && h.start < s.end && h.end > s.start,
            ),
          );
          const narrow = tailPrune(input, old, original, true);
          arms.set("tail", tailPrune(input, old, original, false));
          arms.set("lower", narrow);
          arms.set("repeat", repeated);
          arms.set("rescue", complete(input, repeated, supported));
          arms.set("selective", repeatExtension(input, extendKnown(input, narrow, raw), projected));
        } else if (process.env.LESHY_BOUNDARY_FOLLOWUP === "3") {
          arms.delete("visible");
          const raw = restore(input, e.aligned);
          const known = extendKnown(input, old, raw);
          arms.set("known", known);
          arms.set("command", commandPrune(input, old, votes));
          arms.set("narrow", commandPrune(input, known, votes));
        } else if (process.env.LESHY_BOUNDARY_FOLLOWUP === "2") {
          arms.delete("visible");
          const raw = restore(input, e.aligned);
          const paired = interfacePair(input, old, votes);
          const supported = raw.filter((s) =>
            old.some(
              (h) => s.type === h.type && s.score === h.score && h.start < s.end && h.end > s.start,
            ),
          );
          arms.set("completion", complete(input, old, aligned));
          arms.set("raw", complete(input, old, raw));
          arms.set("supported", complete(input, old, supported));
          arms.set("context", contextualPrune(input, old, votes));
          arms.set("twoCues", paired);
          arms.set("together", complete(input, paired, supported));
        } else if (process.env.LESHY_BOUNDARY_FOLLOWUP === "1") {
          arms.delete("visible");
          const completion = complete(input, old, aligned);
          const agreed = aligned.filter((s) =>
            projected.some((h) => s.type === h.type && h.start === s.start && h.end === s.end),
          );
          const contextual = contextualPrune(input, old, votes);
          arms.set("completion", completion);
          arms.set("agreement", complete(input, old, agreed));
          arms.set("context", contextual);
          arms.set("combined", complete(input, contextual, agreed));
          arms.set("union", combine(input, old, aligned, "union", 0));
          arms.set(
            "contained",
            cautiousAddition(
              input,
              old,
              projected.filter((s) => old.some((h) => h.start >= s.start && h.end <= s.end)),
              votes,
            ),
          );
        } else if (frozen) {
          const add = cautiousAddition(input, old, projected, votes);
          const broad = reinforce(input, old, projected, votes, 0.9);
          arms.set("precision", prune(old, votes, 0.5, 0.05));
          arms.set("joint", prune(broad, votes, 0.5, 0.05));
          arms.set("add", add);
          arms.set("strict", cautiousPrune(old, votes));
          arms.set("paired", cautiousPrune(add, votes));
          if (e.compact) arms.set("compact", await resolved(input, e.compact));
        } else {
          assert(["pilot", "shift-short", "incidents", "develop"].includes(suite));
          for (const [floor, margin] of [
            [0.25, -1],
            [0.4, 0],
            [0.5, 0.05],
            [0.6, 0.1],
            [0.7, 0.1],
          ] as const) {
            arms.set("technical-" + floor, prune(old, votes, floor, margin));
          }
          for (const cutoff of [0.65, 0.75, 0.8, 0.85, 0.9, 0.95]) {
            const merged = reinforce(input, old, projected, votes, cutoff);
            arms.set("add-" + cutoff, merged);
            arms.set("joint-" + cutoff, prune(merged, votes, 0.5, 0.05));
          }
        }
      }
      const memo = new Map<string, Audit>();
      const run = async (spans: Span[]) => {
        const key = digest(spans),
          prior = memo.get(key);
        if (prior) return prior;
        for (const [j, s] of spans.entries()) {
          assert(
            s.start >= (spans[j - 1]?.end ?? 0) &&
              s.end > s.start &&
              s.text === input.slice(s.start, s.end),
          );
        }
        const result = analyze(row, await render(input, spans));
        memo.set(key, result);
        return result;
      };
      const before = await run(old);
      if (i % 97 === 0)
        assert.equal(
          digest(before.result),
          digest(await scrub(input, { config, semantic: async () => restore(input, e.original) })),
        );
      alignedOutputs.push(digest((await run(aligned)).result));
      for (const [arm, spans] of arms) {
        const current = await run(spans);
        const delta = changes(row, before, current, await run(aligned));
        for (const group of new Set(["all", row.format])) {
          const key = [suite, group, arm].join(",");
          const t = results.get(key);
          if (!t) results.set(key, { ...delta });
          else for (const col of Object.keys(delta) as (keyof Counts)[]) t[col] += delta[col];
        }
      }
    }
    if (!batch[0]!.suite) {
      const audit = JSON.parse(
        readFileSync("docs/research/coordinates/" + suite + "-audit.json", "utf8"),
      );
      assert.equal(digest(alignedOutputs), audit.alignedOutputs);
    }
    console.log(suite, rows.length);
  }
  const first = Array.from(results.values())[0]!;
  writeFileSync(
    out,
    [
      "suite,group,arm," + Object.keys(first).join(","),
      ...Array.from(results, ([k, t]) => k + "," + Object.values(t).join(",")),
      "",
    ].join("\n"),
  );
};
if (import.meta.main) await main();
