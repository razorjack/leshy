/// <reference types="node" />
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import type { Prediction } from "../climb/evaluate.ts";
import type { Span } from "../../src/core/types.ts";
import type { PrecisionCase } from "./precision.ts";
import { remoteCases } from "./remote-cases.ts";
import { install, intervene } from "./repeat-intervention.ts";

const [file, mode, identity] = process.argv.slice(2);
assert(file && (mode === "reference" || mode === "factorial" || mode === "rescue"));
const verify = mode !== "reference" ? install() : undefined;
const { restore } = await import("../climb/evaluate.ts");
const { digest } = await import("../climb/score.ts");
const { scrub } = await import("../../src/core/engine.ts");
const { resolveConfig } = await import("../../src/core/config.ts");
const { coverageDelta } = await import("./coverage-delta.ts");
verify?.();
const batch = JSON.parse(readFileSync(file, "utf8")) as {
  corpus: string;
  hash: string;
  data: Prediction[][];
  suite?: string;
};
const { desktopNym } = await import("./nym-config.ts");
const { default: userConfig } = await import("../../leshy.config.ts");
const nym = batch.suite === "nym" ? desktopNym(userConfig) : undefined;
const config = nym?.config ?? resolveConfig();
const rows = remoteCases();
assert.equal(digest(rows), batch.corpus);
assert.equal(rows.length, batch.data.length);
assert.equal(digest(batch.data), batch.hash);

const run = async (row: PrecisionCase, entries: Prediction[]) => {
  const result = await scrub(row.input, {
    config,
    semantic: async () => {
      const spans = restore(row.input, entries);
      return nym ? nym.select(row.input, spans) : spans;
    },
  });
  const control = row.controls[0]!;
  const spans = result.replacements;
  const lines = result.output.split("\n");
  assert.equal(lines.length, row.input.split("\n").length);
  const original = row.input.slice(control.start, control.end);
  const count = original.split("\n").length;
  const technical = (control.start === 0 ? lines.slice(0, count) : lines.slice(-count)).join("\n");
  const name = control.start === 0 ? lines.at(-1) : lines[0];
  const clean = technical === original;
  const mask = spans.flatMap((span) => {
    const from = Math.max(span.sourceStart, row.gold[0]!.start);
    const to = Math.min(span.sourceEnd, row.gold[0]!.end);
    return Array.from({ length: Math.max(0, to - from) }, (_, i) => from + i);
  });
  return { hash: digest(result), spans, clean, name, mask: digest(mask) };
};

type Trial = Awaited<ReturnType<typeof run>>;
const counts = () => ({
  eligible: 0,
  excluded: 0,
  evidenceRemoved: 0,
  controlIntact: 0,
  loss: 0,
  gain: 0,
  sameMaskAsDeletion: 0,
  sameLineAsDeletion: 0,
  sameLineAsBaseline: 0,
  intactAndSameMask: 0,
});
const totals = new Map<string, ReturnType<typeof counts>>();
interface Experiment {
  row: PrecisionCase;
  entries: Prediction[];
  index: number;
  baseline: Trial;
  deletion: Trial;
  loss: boolean;
}

const rescues = new Map<string, number>();
const rescue = async ({ row, entries, index, baseline, deletion, loss }: Experiment) => {
  const removed = entries[index]!;
  const control = row.controls[0]!;
  const base = { input: row.input, control, removed, restore: false, crossing: false, excluded: 0 };
  const observed: Span[] = [];
  const blocked = await intervene({ ...base, withhold: true, observed }, () => run(row, entries));
  if (!loss && coverageDelta(row, baseline.spans, blocked.spans).lost === 0) return;
  const overlap = (s: Span) => s.start < removed.end && s.end > removed.start;
  const substitute = observed.filter(overlap);
  const retained = entries.filter((_, i) => i !== index);
  const later: Span[] = [];
  const settings = { ...base, withhold: true, observed: later, substitute };
  const inserted = await intervene(settings, () => run(row, retained));
  assert(!settings.crossing);
  const survivors = later.filter(overlap);
  const sameOutside =
    digest(observed.filter((s) => !overlap(s))) === digest(later.filter((s) => !overlap(s)));
  const identity = (spans: Span[]) =>
    spans.map((s) => [s.start, s.end, s.type, s.source, s.detector]);
  const same = digest(identity(substitute)) === digest(identity(survivors));
  const kinds = (spans: Span[]) =>
    [...new Set(spans.map((s) => s.source))].sort().join("+") || "none";
  const key = [
    loss ? "loss" : "other",
    kinds(substitute),
    kinds(survivors),
    +same,
    +sameOutside,
    +(inserted.mask === baseline.mask),
    +(inserted.name === baseline.name),
    +(inserted.clean === deletion.clean),
    +inserted.clean,
    +deletion.clean,
    +(deletion.mask === baseline.mask),
    +(blocked.mask === deletion.mask),
  ].join(",");
  rescues.set(key, (rescues.get(key) ?? 0) + 1);
};

const measure = async ({ row, entries, index, baseline, deletion, loss }: Experiment) => {
  const relation = row.id.split("/")[3]!;
  const group = relation + "," + (loss ? "loss" : "other");
  const base = { input: row.input, removed: entries[index]!, control: row.controls[0]! };
  const cells = [];
  for (const withhold of [false, true]) {
    for (const unmask of [false, true]) {
      const cell = { ...base, withhold, restore: unmask, crossing: false, excluded: 0 };
      const trial = await intervene(cell, () => run(row, entries));
      if (!withhold && !unmask) assert.equal(trial.hash, baseline.hash);
      if (unmask && !cell.crossing) assert(trial.clean);
      const key = [group, withhold ? "withheld" : "supplied", unmask ? "restored" : "normal"].join(
        ",",
      );
      cells.push({ key, trial, cell });
    }
  }
  assert.equal((await run(row, entries)).hash, baseline.hash);
  for (const { key, trial, cell } of cells) {
    const c = totals.get(key) ?? counts();
    totals.set(key, c);
    c.eligible++;
    if (cells.some((v) => v.cell.crossing)) {
      c.excluded++;
      continue;
    }
    const change = coverageDelta(row, baseline.spans, trial.spans);
    c.evidenceRemoved += Number(cell.excluded > 0);
    c.controlIntact += Number(trial.clean);
    c.loss += Number(change.lost > 0);
    c.gain += Number(change.gained > 0);
    c.sameMaskAsDeletion += Number(trial.mask === deletion.mask);
    c.sameLineAsDeletion += Number(trial.name === deletion.name);
    c.sameLineAsBaseline += Number(trial.name === baseline.name);
    c.intactAndSameMask += Number(trial.clean && trial.mask === baseline.mask);
  }
};

const hashes: string[] = [];
const losses: { id: string; index: number }[] = [];
let crossing = 0,
  eligible = 0;
for (const [i, row] of rows.entries()) {
  const entries = batch.data[i]!;
  const control = row.controls[0]!;
  const inside = (p: Prediction) => p.start >= control.start && p.end <= control.end;
  if (entries.some((p) => p.start < control.end && p.end > control.start && !inside(p))) {
    crossing++;
    continue;
  }
  if (!entries.some(inside)) continue;
  const baseline = await run(row, entries);
  hashes.push(baseline.hash);
  for (const [index, entry] of entries.entries()) {
    if (!inside(entry)) continue;
    eligible++;
    const deletion = await run(
      row,
      entries.filter((_, j) => index !== j),
    );
    hashes.push(deletion.hash);
    const loss = coverageDelta(row, baseline.spans, deletion.spans).lost > 0;
    if (loss) losses.push({ id: row.id, index });
    const experiment = { row, entries, index, baseline, deletion, loss };
    if (mode === "factorial") await measure(experiment);
    if (mode === "rescue") await rescue(experiment);
  }
}
const provenance = JSON.stringify(
  {
    corpus: batch.corpus,
    predictions: digest(batch.data.map(digest)),
    reference: digest(hashes),
    losses: digest(losses),
    eligible,
    crossing,
    lost: losses.length,
  },
  null,
  2,
);
if (identity) writeFileSync(identity, provenance + "\n", { flag: "wx" });
else console.error(provenance);
if (mode === "rescue") {
  console.log(
    "deletion,before,after,sameEvidence,sameOutside,restoredMask,restoredLine,unchangedControlStatus,clean,deletionClean,deletionMaskIntact,blockedMatchesDeletion,count",
  );
  for (const [key, n] of rescues) console.log(key + "," + n);
}
if (mode === "factorial") {
  console.log(["relation", "deletion", "evidence", "control", ...Object.keys(counts())].join(","));
  for (const [key, c] of totals) console.log([key, ...Object.values(c)].join(","));
}
