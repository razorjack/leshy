import { csv, type Pass } from "./context-report.ts";
import { desktopCases, type DesktopOutcome } from "./desktop-choice.ts";
import { desktopReport, readDesktopPass } from "./desktop-report.ts";
import { coverageDelta } from "./coverage-delta.ts";
import type { Case } from "../climb/data.ts";

const state = (row: Case, positive: DesktopOutcome, control: DesktopOutcome) => {
  const mark = row.gold[0]!;
  const changed = Boolean(control.falseAlarms);
  const target = control.ranges.some(([a, b]) => a < mark.end && mark.start < b);
  const spans = positive.ranges.map(([sourceStart, sourceEnd]) => ({ sourceStart, sourceEnd }));
  const damaged = coverageDelta(row, [], spans).visibleDamaged > 0;
  const unrelated = control.ranges.some(([a, b]) => a < mark.start || mark.end < b);
  const success = !positive.unsafeDocuments && !changed;
  return {
    changed,
    target,
    unrelated,
    damaged,
    success,
    strict: success && !damaged,
    whole: positive.whole,
    partial: positive.partialIndexes.length,
  };
};

export const cueGroup = (rows: Case[], baseline: Pass, candidate: Pass, group: string) => {
  const counts = {
    pairs: 0,
    invalidBefore: 0,
    invalidAfter: 0,
    valid: 0,
    whole: 0,
    partial: 0,
    damaged: 0,
    changed: 0,
    target: 0,
    unrelated: 0,
    success: 0,
    strict: 0,
    won: 0,
    lost: 0,
    newWhole: 0,
    recovered: 0,
    alreadyChanged: 0,
    newlyChanged: 0,
    stayedClean: 0,
    nowClean: 0,
  };
  const wonValues = new Set<string>(),
    lostValues = new Set<string>(),
    wonCells = new Set<string>(),
    lostCells = new Set<string>();
  const invalid = (pass: Pass, i: number) =>
    [pass.records[i]!, pass.records[i + 1]!].some((r) => r.violations || r.nested);
  for (let i = 0; i < rows.length; i += 2) {
    const row = rows[i]!;
    const [role, value, frame, position, format] = row.id.split("/");
    if (
      !["all", role, position, format, role + "-" + format, position + "-" + format].includes(group)
    )
      continue;
    counts.pairs++;
    const a = invalid(baseline, i),
      b = invalid(candidate, i);
    counts.invalidBefore += Number(a);
    counts.invalidAfter += Number(b);
    if (a || b) continue;
    counts.valid++;
    const left = state(row, baseline.records[i]!, baseline.records[i + 1]!);
    const right = state(row, candidate.records[i]!, candidate.records[i + 1]!);
    for (const key of Object.keys(right) as (keyof typeof right)[])
      counts[key] += Number(right[key]);
    const cell = [role, value, frame].join("/");
    if (!left.success && right.success) {
      counts.won++;
      wonValues.add(role + String(value));
      wonCells.add(cell);
    }
    if (left.success && !right.success) {
      counts.lost++;
      lostValues.add(role + String(value));
      lostCells.add(cell);
    }
    if (right.whole > left.whole) counts.newWhole++;
    if (left.whole > right.whole) {
      counts.recovered++;
      if (left.changed && right.changed) counts.alreadyChanged++;
      else if (right.changed) counts.newlyChanged++;
      else if (left.changed) counts.nowClean++;
      else counts.stayedClean++;
    }
  }
  return {
    from: baseline.model,
    model: candidate.model,
    group,
    ...counts,
    wonValues: wonValues.size,
    lostValues: lostValues.size,
    wonCells: wonCells.size,
    lostCells: lostCells.size,
  };
};

if (import.meta.main) {
  const [reference, ...files] = process.argv.slice(2);
  if (!reference || !files.length) throw Error("Supply baseline and comparison workers");
  const baseline = readDesktopPass(reference);
  if (!["cues", "cues-next"].includes(baseline.suite)) throw Error("Expected cue pairs");
  const rows = desktopCases(baseline.suite);
  const groups = new Set(["all"]);
  for (const row of rows) {
    const [role, , , position, format] = row.id.split("/");
    for (const label of [role!, position!, format!, role + "-" + format, position + "-" + format])
      groups.add(label);
  }
  csv(
    files.flatMap((file) => {
      const pass = readDesktopPass(file);
      const report = desktopReport(rows, baseline, pass);
      if (report.baseline.errors || report.candidate.errors) throw Error("Missing records");
      return Array.from(groups, (g) => cueGroup(rows, baseline, pass, g));
    }),
  );
}
