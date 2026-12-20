/// <reference types="node" />
import { digest } from "../climb/score.ts";
import { desktopCases } from "./desktop-choice.ts";
import { desktopReport, readDesktopPass } from "./desktop-report.ts";

// Restrict sensitivity checks to panels with complete, paired scans.
// Otherwise omissions could change the candidate's denominator.
const a = readDesktopPass(process.argv[2]!);
const b = readDesktopPass(process.argv[3]!);
if (a.suite !== "incidents" && a.suite !== "variable")
  throw Error("Expected incidents or variable");
if (a.model !== "gliner" || b.model !== "nym") throw Error("Expected GLiNER then Nym");
const rows = desktopCases(a.suite);
if (desktopReport(rows, a, b).delta.validPairs !== rows.length)
  throw Error("Incomplete comparison");
const groups = new Map<string, number[]>();
const layouts = new Set(rows.map((row) => row.id.split("/")[0]!));
for (const [i, row] of rows.entries()) {
  const layout = row.id.split("/")[0]!;
  const style = row.input.includes("\x1b[") ? "colored" : "uncolored";
  const labels = ["all", style, row.format + "-only"];
  if (a.suite === "incidents") {
    for (const other of layouts)
      if (other !== layout) labels.push("except-" + other, style + "-except-" + other);
  }
  for (const label of labels) {
    const indices = groups.get(label) ?? [];
    indices.push(i);
    groups.set(label, indices);
  }
}
console.log(
  "suite,group,documents,occurrences,clean,glinerWhole,nymWhole,glinerDistinct,nymDistinct,glinerUnsafe,nymUnsafe,glinerAlarms,nymAlarms,newWhole,recoveredWhole,newAlarm,clearedAlarm,lost,gained,damaged,restored",
);
for (const [label, indices] of groups) {
  const subset = indices.map((i) => rows[i]!);
  const corpus = digest(subset);
  const select = (pass: typeof a) => ({
    ...pass,
    corpus,
    records: indices.map((i) => pass.records[i]!),
  });
  const distinct = (pass: typeof a) => {
    const values = new Set<string>();
    for (const i of indices) {
      const row = rows[i]!;
      for (const index of pass.records[i]!.wholeIndexes) {
        const mark = row.gold[index]!;
        values.add(row.input.slice(mark.start, mark.end));
      }
    }
    return values.size;
  };
  const { baseline, candidate, delta } = desktopReport(subset, select(a), select(b));
  console.log(
    [
      a.suite,
      label,
      indices.length,
      baseline.occurrences,
      baseline.clean,
      baseline.whole,
      candidate.whole,
      distinct(a),
      distinct(b),
      baseline.unsafe,
      candidate.unsafe,
      baseline.alarms,
      candidate.alarms,
      delta.newWhole,
      delta.recoveredWhole,
      delta.newAlarm,
      delta.clearedAlarm,
      delta.lost,
      delta.gained,
      delta.damaged,
      delta.restored,
    ].join(","),
  );
}
