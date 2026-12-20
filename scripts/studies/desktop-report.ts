/// <reference types="node" />
import { readFileSync } from "node:fs";
import type { Case } from "../climb/data.ts";
import { digest } from "../climb/score.ts";
import { desktopCases, type DesktopOutcome } from "./desktop-choice.ts";
import { coverageDelta } from "./coverage-delta.ts";

interface Pass {
  suite: string;
  corpus: string;
  model: string;
  predictions?: string;
  outputs: string;
  records: (DesktopOutcome | null)[];
}

export const readDesktopPass = (file: string): Pass => {
  const pass: Pass = JSON.parse(readFileSync(file, "utf8"));
  if (pass.outputs !== digest(pass.records.map((r) => r?.output ?? digest(null))))
    throw Error("Output digest mismatch");
  return pass;
};

const spans = (record: DesktopOutcome) =>
  record.ranges.map(([sourceStart, sourceEnd]) => ({ sourceStart, sourceEnd }));

const counts = () => ({
  errors: 0,
  invalid: 0,
  whole: 0,
  partial: 0,
  unsafe: 0,
  clean: 0,
  alarms: 0,
  identifying: 0,
  excess: 0,
  occurrences: 0,
  wholeDocuments: 0,
});

const add = (result: ReturnType<typeof counts>, record: DesktopOutcome | null) => {
  if (!record) {
    result.errors++;
    return;
  }
  if (record.violations || record.nested) {
    result.invalid++;
    return;
  }
  result.whole += record.whole;
  result.wholeDocuments += Number(record.whole > 0);
  result.partial += record.partialIndexes.length;
  result.unsafe += record.unsafeDocuments;
  result.clean += record.cleanDocuments;
  result.alarms += record.falseAlarms;
  result.identifying += record.identifying;
  result.excess += record.excess;
  result.occurrences += record.occurrences;
};

const deltas = () => ({
  validPairs: 0,
  newWhole: 0,
  recoveredWhole: 0,
  newUnsafe: 0,
  resolvedUnsafe: 0,
  newAlarm: 0,
  clearedAlarm: 0,
  lost: 0,
  gained: 0,
  damaged: 0,
  restored: 0,
  changedResults: 0,
});

const paired = (d: ReturnType<typeof deltas>, row: Case, a: DesktopOutcome, b: DesktopOutcome) => {
  d.validPairs++;
  d.newWhole += b.wholeIndexes.filter((i) => !a.wholeIndexes.includes(i)).length;
  d.recoveredWhole += a.wholeIndexes.filter((i) => !b.wholeIndexes.includes(i)).length;
  d.newUnsafe += Number(b.unsafeDocuments > a.unsafeDocuments);
  d.resolvedUnsafe += Number(a.unsafeDocuments > b.unsafeDocuments);
  d.newAlarm += Number(b.falseAlarms > a.falseAlarms);
  d.clearedAlarm += Number(a.falseAlarms > b.falseAlarms);
  d.changedResults += Number(a.output !== b.output);
  if (row.fragments) return;
  const delta = coverageDelta(row, spans(a), spans(b));
  d.lost += delta.lost;
  d.gained += delta.gained;
  d.damaged += delta.visibleDamaged;
  d.restored += delta.visibleRestored;
};

export const desktopReport = (rows: Case[], a: Pass, b: Pass) => {
  const corpus = digest(rows);
  if (
    a.suite !== b.suite ||
    [a, b].some((pass) => pass.corpus !== corpus || pass.records.length !== rows.length)
  )
    throw Error("Cannot compare unpaired inputs");
  const baseline = counts(),
    candidate = counts(),
    delta = deltas();
  for (const [i, row] of rows.entries()) {
    const before = a.records[i] ?? null,
      after = b.records[i] ?? null;
    add(baseline, before);
    add(candidate, after);
    if (
      before &&
      after &&
      !before.violations &&
      !after.violations &&
      !before.nested &&
      !after.nested
    )
      paired(delta, row, before, after);
  }
  return {
    suite: a.suite,
    from: a.model,
    to: b.model,
    documents: rows.length,
    baseline,
    candidate,
    delta,
    corpus,
    before: a.outputs,
    after: b.outputs,
  };
};

if (import.meta.main) {
  const first = readDesktopPass(process.argv[2]!);
  const second = readDesktopPass(process.argv[3]!);
  console.log(JSON.stringify(desktopReport(desktopCases(first.suite), first, second)));
}
