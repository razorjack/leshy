/// <reference types="node" />
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import userConfig from "../../leshy.config.ts";
import { resolveConfig, type ResolvedConfig } from "../../src/core/config.ts";
import { scrub } from "../../src/core/engine.ts";
import type { Span } from "../../src/core/types.ts";
import type { Case } from "../climb/data.ts";
import { restore, type Prediction } from "../climb/evaluate.ts";
import { digest } from "../climb/score.ts";
import { predictions } from "./coordinate-capture.ts";
import { relaxing, watching } from "./coordinate-hooks.ts";
import { coverageDelta } from "./coverage-delta.ts";
import { desktopCases, desktopOutcome } from "./desktop-choice.ts";
import { desktopNym } from "./nym-config.ts";
import { stages, stageReport, type Pair } from "./paired-stages.ts";
import { styleSequences } from "./terminal-score.ts";
import { evidence } from "./transfer-trace.ts";

interface Capture {
  i: number;
  input: string;
  original: Prediction[];
  aligned: Prediction[];
  windows: { skipped: number; words: number; inputs: string; scores: string }[];
}

const gliner = resolveConfig(userConfig);
const noLone = {
  ...gliner,
  detectors: gliner.detectors.map((d) => (d.kind === "semantic" ? { ...d, loneThreshold: 0 } : d)),
};
const nym = desktopNym(userConfig);
const without = (...ids: string[]) => ({
  ...nym.config,
  detectors: nym.config.detectors.filter((d) => !ids.includes(d.id)),
});
const context = ["context-person", "context-org"];
const noContext = without(...context);
const noExtra = without(...context, "record-person");
const commands = (text: string) => Array.from(styleSequences(text), (m) => m[0]).join("");
type States = ReturnType<typeof stages>;
const traceStages = (row: Case) => {
  const path = new Map<string, Span[]>();
  let other: Span[] = [];
  watching((stage, spans) => {
    // The second scan works in visible-text offsets. Observe it only
    // after the engine has mapped its results back to the source.
    if (path.has("scan") && !path.has("terminal") && stage !== "terminal") return;
    if (stage === "detectors") other = spans.filter((s) => s.source !== "semantic");
    if (stage.startsWith("reject-")) {
      const last = Array.from(path.values()).at(-1)!;
      const next = last.filter((s) => s !== spans[0]);
      const name = stage + "-" + path.size;
      path.set(name, next);
    } else if (stage === "pieces" || stage === "accepted") path.set(stage, [...other, ...spans]);
    else path.set(stage, spans.slice());
  });
  return (states: States) => {
    assert(
      path.has("detectors") && path.has("terminal") && path.has("selections"),
      "Preload coordinate-hooks.ts",
    );
    return states.map(({ adapter, policy, final }, j) => {
      const events: string[] = [];
      let missed = adapter === "whole";
      const update = (stage: string, next: boolean) => {
        if (next !== missed) events.push(stage.replace(/-\d+$/, ""));
        missed = next;
      };
      update("policy", policy === "whole");
      for (const [name, spans] of path)
        update(name, evidence(row.input, row.gold[j]!, spans) === "whole");
      update("output", final === "whole");
      return events;
    });
  };
};

const run = async (
  row: Case,
  config: ResolvedConfig,
  adapter: Span[],
  selected = adapter,
  trace = false,
) => {
  const finish = trace ? traceStages(row) : undefined;
  const result = await scrub(row.input, { config, semantic: async () => selected });
  watching();
  const states = stages(row, adapter, selected, result);
  const record = desktopOutcome(row, result);
  const excess = coverageDelta(row, [], result.replacements).visibleDamaged;
  const paths = finish?.(states);
  return { states, record, result, excess, paths };
};
type Pass = Awaited<ReturnType<typeof run>>;
type Counts = Record<string, number>;
type Table = Map<string, Counts>;
const add = (table: Table, key: string, values: Counts) => {
  const t = table.get(key) ?? {};
  for (const [name, value] of Object.entries(values)) t[name] = (t[name] ?? 0) + value;
  table.set(key, t);
};
const counts = (row: Case, p: Pass) => {
  const { record: r, states, result, excess } = p;
  const n = (stage: keyof States[number], state: string) =>
    states.filter((s) => s[stage] === state).length;
  return {
    documents: 1,
    marks: states.length,
    adapterWhole: n("adapter", "whole"),
    adapterPartial: n("adapter", "partial"),
    policyWhole: n("policy", "whole"),
    policyPartial: n("policy", "partial"),
    whole: n("final", "whole"),
    partial: n("final", "partial"),
    covered: n("final", "covered"),
    lost: states.filter((s) => s.adapter !== "whole" && s.final === "whole").length,
    gained: states.filter((s) => s.adapter === "whole" && s.final !== "whole").length,
    desktopWhole: r.whole,
    unsafe: r.unsafeDocuments,
    clean: r.cleanDocuments,
    alarms: r.falseAlarms,
    mixed: +!!(states.length && excess),
    excess,
    styles: +(commands(row.input) !== commands(result.output)),
    invalid: r.errors + r.violations + r.nested,
  };
};
const changes = (row: Case, a: Pass, b: Pass) => {
  const before = a.result.replacements,
    after = b.result.replacements;
  const delta = coverageDelta(row, before, after);
  let fixed = 0,
    churn = 0;
  for (const s of before) {
    const t = after.find(
      (r) =>
        r.sourceStart === s.sourceStart &&
        r.sourceEnd === s.sourceEnd &&
        r.type === s.type &&
        r.detector === s.detector,
    );
    if (!t) continue;
    fixed++;
    if (s.fake !== t.fake) churn++;
  }
  const both = (test: (l: States[number], r: States[number]) => boolean) =>
    a.states.filter((s, j) => test(s, b.states[j]!)).length;
  const loss = (s: States[number]) => s.adapter !== "whole" && s.final === "whole";
  const gain = (s: States[number]) => s.adapter === "whole" && s.final !== "whole";
  return {
    changed: +(a.result.output !== b.result.output),
    fixed,
    churn,
    ...delta,
    lostDocs: +!!delta.lost,
    newWhole: both((l, r) => l.final !== "whole" && r.final === "whole"),
    clearedWhole: both((l, r) => l.final === "whole" && r.final !== "whole"),
    newIncomplete: both((l, r) => l.final === "covered" && r.final !== "covered"),
    clearedIncomplete: both((l, r) => l.final !== "covered" && r.final === "covered"),
    sameLoss: both((l, r) => loss(l) && loss(r)),
    newLoss: both((l, r) => !loss(l) && loss(r)),
    sameGain: both((l, r) => gain(l) && gain(r)),
    newGain: both((l, r) => !gain(l) && gain(r)),
    newAlarm: +!!(!a.record.falseAlarms && b.record.falseAlarms),
    clearedAlarm: +!!(a.record.falseAlarms && !b.record.falseAlarms),
    newMixed: +!!(row.gold.length && !a.excess && b.excess),
    clearedMixed: +!!(row.gold.length && a.excess && !b.excess),
  };
};
const write = (file: string, rows: Record<string, string | number>[]) => {
  const columns = Object.keys(rows[0]!);
  const lines = rows.map((r) =>
    columns
      .map((c) => {
        assert(r[c] !== undefined && !String(r[c]).includes(","));
        return r[c];
      })
      .join(","),
  );
  writeFileSync(file, [columns.join(","), ...lines, ""].join("\n"));
};
const save = (file: string, table: Table, fields: string[]) =>
  write(
    file,
    Array.from(table, ([key, values]) => {
      const ids = key.split(",");
      assert.equal(ids.length, fields.length);
      return { ...Object.fromEntries(fields.map((f, i) => [f, ids[i]!])), ...values };
    }),
  );

const recordPaths = (table: Table, row: Case, arms: Record<string, Pass>) => {
  for (const model of ["original", "aligned", "nym"]) {
    const p = arms[model]!;
    for (const [j, s] of p.states.entries()) {
      if ((s.adapter === "whole") === (s.final === "whole")) continue;
      const events = p.paths![j]!;
      assert(events.length % 2 === 1);
      const key = [row.format, model, s.adapter, s.final, events.join("+")].join(",");
      const hits = Object.fromEntries(
        Object.entries(arms).map(([name, value]) => [
          name,
          Number(value.states[j]!.final !== "whole"),
        ]),
      );
      add(table, key, { mentions: 1, ...hits });
    }
  }
};

const main = async () => {
  const [suite, gFile, nFile, capture, prefix] = process.argv.slice(2);
  if (!suite || !gFile || !nFile || !capture || !prefix)
    throw Error("Expected suite, G and N traces, capture and output prefix");
  const rows = desktopCases(suite);
  const g = predictions(gFile, suite, "gliner"),
    n = predictions(nFile, suite, "nym");
  const entries: Capture[] = readFileSync(capture, "utf8")
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
  assert.equal(entries.length, rows.length);
  const totals: Table = new Map(),
    deltas: Table = new Map(),
    paths: Table = new Map(),
    checks: Table = new Map();
  const pairs: Pair[] = [];
  const outputs: string[] = [];
  let maxScoreDelta = 0;
  for (const [i, row] of rows.entries()) {
    const entry = entries[i]!;
    assert.equal(entry.i, i);
    assert.equal(entry.input, digest(row.input));
    assert.equal(entry.original.length, g.trace[i]!.length);
    let differing = 0;
    for (const [j, span] of entry.original.entries()) {
      const frozen = g.trace[i]![j]!;
      assert.deepEqual({ ...span, score: frozen.score }, frozen);
      const difference = Math.abs(span.score - frozen.score);
      maxScoreDelta = Math.max(maxScoreDelta, difference);
      differing += Number(!!difference);
    }
    const skipped = entry.windows.filter((w) => w.skipped);
    if (!skipped.length) assert.deepEqual(entry.aligned, entry.original);
    add(checks, row.format, {
      documents: 1,
      windows: entry.windows.length,
      skippedWindows: skipped.length,
      skippedWords: skipped.reduce((s, w) => s + w.skipped, 0),
      proposals: entry.original.length,
      scoreDiffs: differing,
      scoreDocs: +!!differing,
      changedAdapters: +(digest(entry.original) !== digest(entry.aligned)),
    });
    const old = restore(row.input, entry.original),
      next = restore(row.input, entry.aligned);
    const raw = restore(row.input, n.trace[i]!);
    const selected = nym.select(row.input, raw);
    const original = await run(row, gliner, old, old, true);
    const aligned = await run(row, gliner, next, next, true);
    const candidate = await run(row, nym.config, raw, selected, true);
    assert.equal(digest(original.record), digest(g.records[i]), "G record " + i);
    assert.equal(digest(candidate.record), digest(n.records[i]), "N record " + i);
    outputs.push(aligned.record.output);
    relaxing("style");
    const bracket = await run(row, gliner, old);
    relaxing("punctuation");
    const punctuation = await run(row, gliner, old);
    relaxing("field");
    const field = await run(row, gliner, next);
    relaxing("none");
    const arms: Record<string, Pass> = {
      original,
      aligned,
      nym: candidate,
      emptyG: await run(row, gliner, []),
      emptyN: await run(row, nym.config, []),
      nRaw: await run(row, nym.config, raw),
      nShared: await run(row, gliner, raw, selected),
      nNoLone: await run(row, noLone, raw, selected),
      nNoContext: await run(row, noContext, raw, selected),
      nNoExtra: await run(row, noExtra, raw, selected),
      gNym: await run(row, nym.config, old),
      alignedNym: await run(row, nym.config, next),
      bracket,
      punctuation,
      field,
      gNoLone: await run(row, noLone, old),
      alignedNoLone: await run(row, noLone, next),
    };
    pairs.push({ row, g: aligned.states, n: candidate.states });
    for (const [name, p] of Object.entries(arms))
      add(totals, row.format + "," + name, counts(row, p));
    for (const [name, a, b] of [
      ["coordinate", original, aligned],
      ["choice", aligned, candidate],
      ["selection", arms.nRaw!, candidate],
      ["config", arms.nShared!, candidate],
      ["empty", arms.emptyG!, arms.emptyN!],
      ["bracket", original, bracket],
      ["punctuation", original, punctuation],
      ["field", aligned, field],
      ["cutoffs", arms.nShared!, arms.nNoLone!],
      ["custom", arms.nNoLone!, candidate],
      ["context", arms.nNoContext!, candidate],
      ["record", arms.nNoExtra!, arms.nNoContext!],
      ["weak", aligned, arms.alignedNoLone!],
    ] as const)
      add(deltas, row.format + "," + name, changes(row, a, b));
    recordPaths(paths, row, arms);
    if ((i + 1) % 288 === 0) console.log(i + 1);
  }
  const groups = stageReport(pairs);
  write(prefix + "-stages.csv", groups);
  save(prefix + "-arms.csv", totals, ["format", "arm"]);
  save(prefix + "-changes.csv", deltas, ["format", "comparison"]);
  save(prefix + "-paths.csv", paths, ["format", "model", "from", "to", "changes"]);
  save(prefix + "-checks.csv", checks, ["format"]);
  console.log({
    maxScoreDelta,
    windowDigest: digest(entries.map((e) => e.windows)),
    alignedOutputs: digest(outputs),
  });
};
if (import.meta.main) await main();
