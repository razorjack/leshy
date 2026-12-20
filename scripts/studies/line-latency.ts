/// <reference types="node" />
import { readFileSync } from "node:fs";
import { digest } from "../climb/score.ts";
import { lineEdits, lineRevisions } from "./line-edits.ts";
import { desktopReport, readDesktopPass } from "./desktop-report.ts";

interface Sample {
  idle: number;
  before: { thermal: string; battery: boolean };
  after: { thermal: string; battery: boolean };
  runtime: { version: string; rendererPeakKiB: number[] };
  timing: { durations: number[]; windows: { hits: number; misses: number }[]; startup: number };
}
const rows = lineEdits();
const outputs = new Map<string, string>();
const summarize = (file: string) => {
  const pass = readDesktopPass(file);
  const { idle, before, after, runtime, timing } = JSON.parse(readFileSync(file, "utf8")) as Sample;
  if (
    pass.suite !== "line-edits" ||
    !Number.isFinite(idle) ||
    timing.windows.length !== rows.length ||
    timing.durations.length !== rows.length ||
    desktopReport(rows, pass, pass).delta.validPairs !== rows.length
  )
    throw Error("Incomplete measured pass");
  const previous = outputs.get(pass.model);
  if (previous && previous !== pass.outputs) throw Error("Non-repeatable output");
  outputs.set(pass.model, pass.outputs);
  const undoChanges = rows.filter(
    (row, i) =>
      row.format === "undo" &&
      pass.records[i]!.output !== pass.records[i + 1 - lineRevisions.length]!.output,
  ).length;
  return ["all", ...lineRevisions].map((revision) => {
    const selected = rows.flatMap((r, i) =>
      revision === "all" || revision === r.format ? [i] : [],
    );
    const durations = selected.map((i) => timing.durations[i]!).sort((a, b) => a - b);
    const quantile = (q: number) => durations[Math.ceil(q * durations.length) - 1]!.toFixed(2);
    return {
      model: pass.model,
      revision,
      count: selected.length,
      median: quantile(0.5),
      p95: quantile(0.95),
      p99: quantile(0.99),
      hits: selected.reduce((n, i) => n + timing.windows[i]!.hits, 0),
      misses: selected.reduce((n, i) => n + timing.windows[i]!.misses, 0),
      idle: idle.toFixed(4),
      thermalStart: before.thermal,
      thermalEnd: after.thermal,
      batteryStart: before.battery,
      batteryEnd: after.battery,
      electron: runtime.version,
      rendererPeakKiB: Math.max(...runtime.rendererPeakKiB),
      startup: timing.startup.toFixed(2),
      undoChanges,
      outputs: pass.outputs,
    };
  });
};

const [mode, ...files] = process.argv.slice(2);
const accuracy = (left: string, right: string) => {
  const a = readDesktopPass(left),
    b = readDesktopPass(right);
  if (desktopReport(rows, a, b).delta.validPairs !== rows.length)
    throw Error("Incomplete comparison");
  return ["eighth", "ninth"].map((position) => {
    const ids = rows.flatMap((row, i) => (row.id.includes("/" + position + "/") ? [i] : []));
    const subset = ids.map((i) => rows[i]!);
    const select = (pass: typeof a) => ({
      ...pass,
      records: ids.map((i) => pass.records[i]!),
      corpus: digest(subset),
    });
    const { baseline, candidate, delta } = desktopReport(subset, select(a), select(b));
    return {
      position,
      beforeWhole: baseline.whole,
      afterWhole: candidate.whole,
      beforeUnsafe: baseline.unsafe,
      afterUnsafe: candidate.unsafe,
      beforeAlarms: baseline.alarms,
      afterAlarms: candidate.alarms,
      ...delta,
    };
  });
};
const report = (mode: string | undefined) => {
  if (mode === "timing" && files.length) return files.flatMap(summarize);
  if (mode === "quality" && files.length === 2) return accuracy(files[0]!, files[1]!);
  throw Error("Expected timing files or quality before and after");
};
const table = report(mode);
console.log(Object.keys(table[0]!).join(","));
for (const record of table) console.log(Object.values(record).join(","));
