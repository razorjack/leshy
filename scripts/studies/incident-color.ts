/// <reference types="node" />
import { desktopIncidents, plainInspect } from "./desktop-incidents.ts";
import { desktopReport, readDesktopPass } from "./desktop-report.ts";
import type { DesktopOutcome } from "./desktop-choice.ts";

const colored = readDesktopPass(process.argv[2]!);
const plain = readDesktopPass(process.argv[3]!);
const rows = desktopIncidents();
const verify = (pass: typeof plain, cases: typeof rows, suite: string) => {
  const report = desktopReport(cases, pass, pass);
  if (pass.suite !== suite || report.delta.validPairs !== cases.length) throw Error("Invalid pass");
};
if (plain.model !== colored.model) throw Error("Different models");
verify(plain, plainInspect(), "plain-inspect");
if (colored.suite !== "incidents") throw Error("Expected incidents");
desktopReport(rows, colored, colored);

const compare = (before: DesktopOutcome, after: DesktopOutcome) => {
  if (before.nested || before.violations || after.nested || after.violations)
    throw Error("Invalid color pair");
  return [
    before.whole,
    after.whole,
    after.wholeIndexes.filter((i) => !before.wholeIndexes.includes(i)).length,
    before.wholeIndexes.filter((i) => !after.wholeIndexes.includes(i)).length,
    before.unsafeDocuments,
    after.unsafeDocuments,
    before.falseAlarms,
    after.falseAlarms,
    Number(!before.falseAlarms && after.falseAlarms),
    Number(before.falseAlarms && !after.falseAlarms),
  ];
};
const panels = new Map<string, DesktopOutcome[]>();
for (const [i, row] of rows.entries()) {
  if (!["plain", "ansi", "inspect"].includes(row.format)) continue;
  const panel = panels.get(row.format) ?? [];
  const result = colored.records[i];
  if (!result) throw Error("Missing scan");
  panel.push(result);
  panels.set(row.format, panel);
}
for (const format of ["ansi", "inspect"]) {
  const before = panels.get(format)!;
  const after = format === "ansi" ? panels.get("plain")! : plain.records;
  if (before.length !== after.length) throw Error("Unpaired");
  const totals = before
    .map((row, i) => compare(row, after[i]!))
    .reduce((acc, current) => acc.map((value, i) => value + current[i]!));
  console.log([plain.model, format, before.length, ...totals].join(","));
}
