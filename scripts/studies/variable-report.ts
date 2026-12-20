/// <reference types="node" />
import { desktopCases } from "./desktop-choice.ts";
import { desktopReport, readDesktopPass } from "./desktop-report.ts";

// Whole-occurrence scoring cannot distinguish a surviving surname from
// one character. Count intact words by source position without assuming
// which word is the surname across languages.
const totals = () => ({
  names: 0,
  whole: 0,
  partial: 0,
  firstIntact: 0,
  lastIntact: 0,
  lastOnly: 0,
  fullyCovered: 0,
  clean: 0,
  alarms: 0,
  runnerChanged: 0,
});
console.log(["pipeline", "style", ...Object.keys(totals())].join(","));
for (const file of process.argv.slice(2)) {
  const pass = readDesktopPass(file);
  if (pass.suite !== "variable" && pass.suite !== "styled-variable")
    throw Error("Expected variable logs");
  const rows = desktopCases(pass.suite);
  if (desktopReport(rows, pass, pass).delta.validPairs !== rows.length)
    throw Error("Invalid output");
  const groups = new Map<string, ReturnType<typeof totals>>();
  for (const [i, row] of rows.entries()) {
    const style = row.format.split("-").at(-1)!;
    const group = groups.get(style) ?? totals();
    groups.set(style, group);
    const record = pass.records[i]!;
    const hit = (start: number, end: number) =>
      record.ranges.some(([a, b]) => a < end && b > start);
    const mark = row.gold[0];
    if (!mark) {
      group.clean++;
      group.alarms += record.falseAlarms;
      if ([...row.input.matchAll(/\[runner\]/g)].some((m) => hit(m.index + 1, m.index + 7)))
        group.runnerChanged++;
      continue;
    }
    const name = row.input.slice(mark.start, mark.end);
    const firstEnd = mark.start + name.indexOf(" "),
      lastStart = mark.start + name.lastIndexOf(" ") + 1;
    if (firstEnd <= mark.start || lastStart >= mark.end) throw Error("Expected multiple words");
    group.names++;
    group.whole += record.whole;
    group.partial += record.partialIndexes.length;
    group.firstIntact += Number(!hit(mark.start, firstEnd));
    group.lastIntact += Number(!hit(lastStart, mark.end));
    const visible = name
      .split("")
      .filter((_, j) => !hit(mark.start + j, mark.start + j + 1))
      .join("")
      .trim();
    group.lastOnly += Number(visible === row.input.slice(lastStart, mark.end));
    group.fullyCovered += Number(!record.unsafeDocuments);
  }
  for (const [style, counts] of groups)
    console.log([pass.model, style, ...Object.values(counts)].join(","));
}
