import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { digest } from "../climb/score.ts";
import { comparisonCases } from "./corpus.ts";
import type { Pass, Pipeline, Row } from "./pass.ts";

const directory = ".benchmark/comparison/";
mkdirSync(directory, { recursive: true });
const cases = comparisonCases();
const run = (pipeline: Pipeline) => {
  execFileSync(process.execPath, ["scripts/comparison/pass.ts", pipeline], { stdio: "inherit" });
  const pass = JSON.parse(readFileSync(directory + pipeline + ".json", "utf8")) as Pass;
  if (
    pass.corpus !== digest(cases) ||
    pass.rows.length !== cases.length ||
    pass.rows.some((row, i) => row.id !== cases[i]!.id)
  )
    throw new Error("Unpaired cases");
  return pass;
};

const desktop = run("desktop");
const nym = run("nym");
const context = run("context");
const nymRepeat = run("nym");
const desktopRepeat = run("desktop");
const passes = [desktop, nym, context];
const time = (first: Pass, second: Pass) => {
  if (first.outputDigest !== second.outputDigest || digest(first.rows) !== digest(second.rows))
    throw new Error("Results changed on repetition: " + first.pipeline);
  const times = [...first.times, ...second.times].sort((a, b) => a - b);
  const percentile = (q: number) => Number(times[Math.ceil(q * times.length) - 1]!.toFixed(2));
  return {
    medianMs: percentile(0.5),
    p95Ms: percentile(0.95),
    peakMiB: Math.round(Math.max(first.peakKiB, second.peakKiB) / 1024),
  };
};

const unsafe = (row: Row) => !!row.defect || row.whole.length > 0 || row.fragments.length > 0;
const describe = (rows: Row[]) => {
  const valid = rows.filter((row) => !row.defect);
  const sum = (field: "identifying" | "excess" | "inexact" | "uncovered") =>
    valid.reduce((n, row) => n + row[field], 0);
  return {
    failedDocuments: rows.filter((row, i) => cases[i]!.gold.length && unsafe(row)).length,
    cleanFailures: rows.filter((row, i) => !cases[i]!.gold.length && (row.alarm || row.defect))
      .length,
    defects: rows.length - valid.length,
    alarms: valid.filter((r) => r.alarm).length,
    whole: valid.flatMap((r) => r.whole).length,
    fragments: valid.flatMap((r) => r.fragments).length,
    identifying: sum("identifying"),
    excess: sum("excess"),
    inexact: sum("inexact"),
    uncovered: sum("uncovered"),
  };
};
const paired = (a: Pass, b: Pass) => {
  const counts = { bothFailed: 0, firstOnlyFailed: 0, secondOnlyFailed: 0, bothPassed: 0 };
  for (const [i, row] of a.rows.entries()) {
    if (!cases[i]!.gold.length) continue;
    const first = unsafe(row),
      second = unsafe(b.rows[i]!);
    if (first && second) counts.bothFailed++;
    else if (first) counts.firstOnlyFailed++;
    else if (second) counts.secondOnlyFailed++;
    else counts.bothPassed++;
  }
  return counts;
};
const summary = {
  corpus: desktop.corpus,
  documents: cases.length,
  positive: cases.filter((c) => c.gold.length).length,
  occurrences: cases.flatMap((c) => c.gold).length,
  results: Object.fromEntries(passes.map((p) => [p.pipeline, describe(p.rows)])),
  paired: { desktopVsNym: paired(desktop, nym), contextVsNym: paired(context, nym) },
  timing: { desktop: time(desktop, desktopRepeat), nym: time(nym, nymRepeat) },
};
console.log(JSON.stringify(summary, null, 2));
writeFileSync(directory + "summary.json", JSON.stringify(summary, null, 2) + "\n");
const lines = [
  "pipeline,id,defect,wholeIndexes,fragmentIndexes,identifying,excess,inexact,uncovered,alarm",
];
for (const pass of passes)
  for (const r of pass.rows)
    lines.push(
      [
        pass.pipeline,
        r.id,
        r.defect,
        r.whole.join("|"),
        r.fragments.join("|"),
        r.identifying,
        r.excess,
        r.inexact,
        r.uncovered,
        Number(r.alarm),
      ].join(","),
    );
writeFileSync(directory + "cases.csv", lines.join("\n") + "\n");
