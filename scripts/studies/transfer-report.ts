/// <reference types="node" />
import type { Case } from "../climb/data.ts";
import { digest } from "../climb/score.ts";
import { desktopCases, type DesktopOutcome } from "./desktop-choice.ts";
import { desktopReport, readDesktopPass } from "./desktop-report.ts";
import { coverageDelta } from "./coverage-delta.ts";

type Pass = ReturnType<typeof readDesktopPass>;
export const exposure = (record: DesktopOutcome, index: number) => {
  if (record.wholeIndexes.includes(index)) return "whole";
  if (record.partialIndexes.includes(index)) return "partial";
  return "covered";
};

const metrics = () => ({
  whole: 0,
  partial: 0,
  unsafe: 0,
  alarms: 0,
  mixedDamage: 0,
  excess: 0,
  exposedIncidents: 0,
  wholeValues: 0,
  personWhole: 0,
  orgWhole: 0,
  personWithWord: 0,
  orgWithWord: 0,
  firstIntact: 0,
  lastIntact: 0,
});
const inspect = (row: Case, record: DesktopOutcome, counts: ReturnType<typeof metrics>) => {
  const replacements = record.ranges.map(([sourceStart, sourceEnd]) => ({
    sourceStart,
    sourceEnd,
  }));
  const excess = coverageDelta(row, [], replacements).visibleDamaged;
  counts.excess += excess;
  counts.mixedDamage += Number(excess > 0 && row.gold.length > 0);
  counts.whole += record.whole;
  counts.partial += record.partialIndexes.length;
  counts.unsafe += record.unsafeDocuments;
  counts.alarms += record.falseAlarms;
  const intact = (start: number, end: number) =>
    !record.ranges.some(([a, b]) => a < end && b > start);
  for (const [index, mark] of row.gold.entries()) {
    if (mark.type !== "person" && mark.type !== "org") throw Error("Unknown entity type");
    const text = row.input.slice(mark.start, mark.end);
    const words = Array.from(text.matchAll(/[\p{L}\p{M}\p{N}]+/gu), (m) =>
      intact(mark.start + m.index, mark.start + m.index + m[0].length),
    );
    if (!words.length) throw Error("Expected a visible word");
    if (words.some(Boolean)) counts[mark.type === "person" ? "personWithWord" : "orgWithWord"]++;
    if (record.wholeIndexes.includes(index))
      counts[mark.type === "person" ? "personWhole" : "orgWhole"]++;
    if (mark.type === "person" && words.length >= 2) {
      if (words[0]) counts.firstIntact++;
      if (words.at(-1)) counts.lastIntact++;
    }
  }
};

const aggregate = (rows: Case[], pass: Pass) => {
  const counts = metrics();
  const values = new Set<string>(),
    incidents = new Set<string>();
  for (const [index, row] of rows.entries()) {
    const record = pass.records[index]!;
    inspect(row, record, counts);
    if (record.unsafeDocuments) incidents.add(row.id.split("/")[1]!);
    for (const i of record.wholeIndexes) {
      const g = row.gold[i]!;
      values.add(row.input.slice(g.start, g.end));
    }
  }
  counts.exposedIncidents = incidents.size;
  counts.wholeValues = values.size;
  return counts;
};

export const groupsFor = (rows: Case[]) => {
  const families = new Set(rows.map((r) => r.id.split("/")[0]!));
  const groups = new Map<string, number[]>();
  for (const [i, row] of rows.entries()) {
    const [family, , position] = row.id.split("/");
    const labels = ["all", row.format, position!, position + "-" + row.format, "family-" + family];
    if (row.format !== "plain")
      labels.push("styled", "styled-family-" + family, "styled-" + position);
    for (const other of families)
      if (other !== family) {
        labels.push("without-" + other);
        if (row.format !== "plain") labels.push("styled-without-" + other);
      }
    for (const label of labels) {
      const indices = groups.get(label) ?? [];
      indices.push(i);
      groups.set(label, indices);
    }
  }
  return groups;
};

// Cluster repeated presentations and mentions before counting which
// incidents favor a pipeline. Magnitudes remain in the occurrence table.
const direction = (rows: Case[], left: Pass, right: Pass) => {
  const net = new Map<string, { whole: number; unsafe: number; alarm: number }>();
  for (const [i, row] of rows.entries()) {
    const incident = row.id.split("/")[1]!;
    const previous = net.get(incident) ?? { whole: 0, unsafe: 0, alarm: 0 };
    const a = left.records[i]!,
      b = right.records[i]!;
    previous.whole += b.whole - a.whole;
    previous.unsafe += b.unsafeDocuments - a.unsafeDocuments;
    previous.alarm += b.falseAlarms - a.falseAlarms;
    net.set(incident, previous);
  }
  const changes = Array.from(net.values());
  return {
    wholeBetter: changes.filter((r) => r.whole < 0).length,
    wholeWorse: changes.filter((r) => r.whole > 0).length,
    unsafeBetter: changes.filter((r) => r.unsafe < 0).length,
    unsafeWorse: changes.filter((r) => r.unsafe > 0).length,
    alarmsBetter: changes.filter((r) => r.alarm < 0).length,
    alarmsWorse: changes.filter((r) => r.alarm > 0).length,
  };
};

const prefix = (prefix: string, counts: ReturnType<typeof metrics>) =>
  Object.fromEntries(
    Object.entries(counts).map(([field, value]) => [
      prefix + field[0]!.toUpperCase() + field.slice(1),
      value,
    ]),
  );
export const comparePanel = (rows: Case[], a: Pass, b: Pass) => {
  if (desktopReport(rows, a, b).delta.validPairs !== rows.length)
    throw Error("Incomplete comparison");
  return Array.from(groupsFor(rows), ([group, indices]) => {
    const subset = indices.map((i) => rows[i]!);
    const corpus = digest(subset);
    const select = (pass: Pass) => ({
      ...pass,
      corpus,
      records: indices.map((i) => pass.records[i]!),
    });
    const left = select(a),
      right = select(b);
    const { baseline, delta } = desktopReport(subset, left, right);
    const marks = subset.flatMap((row) => row.gold);
    return {
      group,
      from: a.model,
      to: b.model,
      documents: subset.length,
      clean: baseline.clean,
      incidents: new Set(subset.map((row) => row.id.split("/")[1])).size,
      persons: marks.filter((g) => g.type === "person").length,
      organizations: marks.filter((g) => g.type === "org").length,
      multiwordPeople: subset.reduce(
        (n, row) =>
          n +
          row.gold.filter(
            (g) =>
              g.type === "person" &&
              (row.input.slice(g.start, g.end).match(/[\p{L}\p{M}\p{N}]+/gu)?.length ?? 0) > 1,
          ).length,
        0,
      ),
      ...prefix("before", aggregate(subset, left)),
      ...prefix("after", aggregate(subset, right)),
      ...delta,
      ...direction(subset, left, right),
    };
  });
};

if (import.meta.main) {
  const files = process.argv.slice(2);
  if (!files.length || files.length % 2)
    throw Error("Expected one or more pairs of transfer passes");
  let header = true;
  for (let i = 0; i < files.length; i += 2) {
    const a = readDesktopPass(files[i]!),
      b = readDesktopPass(files[i + 1]!);
    if (a.suite !== "independent" && a.suite !== "styled-independent")
      throw Error("Expected transfer panel");
    const rows = desktopCases(a.suite);
    for (const row of comparePanel(rows, a, b)) {
      if (header) console.log(Object.keys(row).join(","));
      header = false;
      console.log(Object.values(row).join(","));
    }
  }
}
