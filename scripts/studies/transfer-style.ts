/// <reference types="node" />
import { unstyled } from "../../src/core/detect/terminal.ts";
import { exposure } from "./transfer-report.ts";
import type { Case } from "../climb/data.ts";
import { desktopCases, type DesktopOutcome } from "./desktop-choice.ts";
import { desktopReport, readDesktopPass } from "./desktop-report.ts";
import { coverageDelta } from "./coverage-delta.ts";

const visibleRanges = (row: Case, result: DesktopOutcome) => {
  const offset = (index: number) => unstyled(row.input.slice(0, index)).length;
  return result.ranges.map(([start, end]) => ({
    sourceStart: offset(start),
    sourceEnd: offset(end),
  }));
};
const transitions = () => ({
  coveredCovered: 0,
  coveredPartial: 0,
  coveredWhole: 0,
  partialCovered: 0,
  partialPartial: 0,
  partialWhole: 0,
  wholeCovered: 0,
  wholePartial: 0,
  wholeWhole: 0,
});

const compare = (plain: Case, styled: Case, a: DesktopOutcome, b: DesktopOutcome) => {
  if (
    plain.format !== "plain" ||
    plain.input !== unstyled(styled.input) ||
    plain.id.slice(0, -plain.format.length) !== styled.id.slice(0, -styled.format.length) ||
    plain.gold.length !== styled.gold.length
  )
    throw Error("Mismatched style pair");
  const counts = transitions();
  for (const [j, mark] of styled.gold.entries()) {
    const source = plain.gold[j]!;
    if (
      source.type !== mark.type ||
      source.start !== unstyled(styled.input.slice(0, mark.start)).length ||
      plain.input.slice(source.start, source.end) !== styled.input.slice(mark.start, mark.end)
    )
      throw Error("Mismatched style mark");
    const from = exposure(a, j);
    const to = exposure(b, j);
    const key = from + to[0]!.toUpperCase() + to.slice(1);
    counts[key as keyof typeof counts]++;
  }
  const delta = coverageDelta(plain, visibleRanges(plain, a), visibleRanges(styled, b));
  return {
    ...counts,
    newUnsafe: Number(a.unsafeDocuments < b.unsafeDocuments),
    resolvedUnsafe: Number(a.unsafeDocuments > b.unsafeDocuments),
    newAlarm: Number(a.falseAlarms < b.falseAlarms),
    clearedAlarm: Number(a.falseAlarms > b.falseAlarms),
    lost: delta.lost,
    gained: delta.gained,
    damaged: delta.visibleDamaged,
    restored: delta.visibleRestored,
    changedMask: Number(delta.lost + delta.gained + delta.damaged + delta.restored > 0),
  };
};

export const styleEffect = (rows: Case[], pass: ReturnType<typeof readDesktopPass>) => {
  if (
    !rows.length ||
    rows.length % 3 ||
    desktopReport(rows, pass, pass).delta.validPairs !== rows.length
  )
    throw Error("Incomplete comparison");
  return ["block", "target"].map((style, index) => {
    const counts: Record<string, number> = {};
    for (let i = 0; i < rows.length; i += 3) {
      const j = i + index + 1;
      if (rows[j]!.format !== style) throw Error("Unexpected style");
      const pair = compare(rows[i]!, rows[j]!, pass.records[i]!, pass.records[j]!);
      for (const [key, value] of Object.entries(pair)) counts[key] = (counts[key] ?? 0) + value;
    }
    return { model: pass.model, style, pairs: rows.length / 3, ...counts };
  });
};

if (import.meta.main) {
  const rows = desktopCases("independent");
  let header = true;
  for (const file of process.argv.slice(2)) {
    const pass = readDesktopPass(file);
    for (const row of styleEffect(rows, pass)) {
      if (header) console.log(Object.keys(row).join(","));
      header = false;
      console.log(Object.values(row).join(","));
    }
  }
}
