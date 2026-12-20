/// <reference types="node" />
import { readFileSync } from "node:fs";
import { revisions } from "./worker-edits.ts";
import { desktopCases } from "./desktop-choice.ts";
import { readDesktopPass, desktopReport } from "./desktop-report.ts";

interface Power {
  thermal: string;
  battery: boolean;
}
interface Measurements {
  idle?: number;
  before?: Power;
  after?: Power;
  runtime: { version: string; rendererPeakKiB: number[] };
  timing: {
    startup: number;
    windows: { hits: number; misses: number }[];
    durations: number[];
    cores: number;
    isolated: boolean;
  };
}
const rows = desktopCases("edits");
const hashes = new Map<string, string>();
const summarize = (file: string) => {
  const pass = readDesktopPass(file);
  const { idle, before, after, runtime, timing } = JSON.parse(
    readFileSync(file, "utf8"),
  ) as Measurements;
  const { durations, windows } = timing;
  if (
    pass.suite !== "edits" ||
    durations.length !== rows.length ||
    desktopReport(rows, pass, pass).delta.validPairs !== rows.length
  )
    throw Error("Incomplete edits pass");
  if (pass.model.startsWith("nym") && windows.length !== rows.length)
    throw Error("Missing Nym window counts");
  const model = pass.model.replace(/-cache$/, "");
  if ((hashes.get(model) ?? pass.outputs) !== pass.outputs)
    throw Error("Output drift for " + model);
  hashes.set(model, pass.outputs);
  let undo = 0;
  let original = "";
  for (const [i, row] of rows.entries()) {
    const hash = pass.records[i]!.output;
    if (row.format === "original") original = hash;
    if (row.format === "undo" && hash !== original) undo++;
  }
  const distribution = (values: number[]) => {
    const sorted = values.sort((a, b) => a - b);
    return [
      values.length,
      ...[0.5, 0.95, 0.99].map((q) => sorted[Math.ceil(q * sorted.length) - 1]!.toFixed(2)),
    ];
  };
  return [
    pass.model,
    runtime.version,
    timing.cores,
    timing.isolated,
    idle?.toFixed(4) ?? "",
    before?.thermal ?? "",
    after?.thermal ?? "",
    before?.battery ?? "",
    after?.battery ?? "",
    timing.startup.toFixed(2),
    Math.max(...runtime.rendererPeakKiB),
    ...distribution(durations.slice()),
    ...distribution(durations.filter((_, i) => rows[i]!.format !== "original")),
    ...Object.keys(revisions).map(
      (format) => distribution(durations.filter((_, i) => rows[i]!.format === format))[1],
    ),
    windows.reduce((sum, w) => sum + w.hits, 0),
    windows.reduce((sum, w) => sum + w.misses, 0),
    undo,
    pass.outputs,
  ];
};
console.log(
  "model,electron,cores,isolated,idleFraction,thermalStart,thermalEnd,batteryStart,batteryEnd,warmupMs,rendererPeakKiB,requests,medianMs,p95Ms,p99Ms,edits,editMedianMs,editP95Ms,editP99Ms,originalMedianMs,wordMedianMs,widthMedianMs,oneMedianMs,nineMedianMs,undoMedianMs,hits,misses,undoChanges,outputs",
);
for (const file of process.argv.slice(2)) console.log(summarize(file).join(","));
