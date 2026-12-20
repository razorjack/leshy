/// <reference types="node" />
import { digest } from "../climb/score.ts";
import { desktopIncidents } from "./desktop-incidents.ts";
import { desktopReport, readDesktopPass } from "./desktop-report.ts";
import type { DesktopOutcome } from "./desktop-choice.ts";

const rows = desktopIncidents();
const first = readDesktopPass(process.argv[2]!);
const second = readDesktopPass(process.argv[3]!);
const comparison = desktopReport(rows, first, second);
if (comparison.suite !== "incidents") throw Error("Expected incident passes");

type Group = { a: DesktopOutcome; b: DesktopOutcome; index: number };
const summaries = (pairs: Group[], side: "a" | "b") => {
  const sources = new Set<string>(),
    values = new Set<string>();
  const occurrenceMasks = new Map<string, boolean[]>();
  let newWhole = 0,
    recoveredWhole = 0;
  let whole = 0,
    unsafe = 0,
    alarms = 0;
  for (const pair of pairs) {
    const row = rows[pair.index]!,
      record = pair[side];
    const id = row.id.slice(0, row.id.lastIndexOf("/"));
    if (record.whole) sources.add(id);
    whole += record.whole;
    unsafe += record.unsafeDocuments;
    alarms += record.falseAlarms;
    for (const [index, mark] of row.gold.entries()) {
      const exposed = record.wholeIndexes.includes(index);
      if (exposed) values.add(row.input.slice(mark.start, mark.end));
      const key = id + "/" + index;
      const masks = occurrenceMasks.get(key) ?? [];
      masks.push(exposed);
      occurrenceMasks.set(key, masks);
    }
  }
  let complete = 0,
    flips = 0;
  for (const masks of occurrenceMasks.values()) {
    if (masks.length !== 6) continue;
    complete++;
    if (masks.some((mask) => mask !== masks[0])) flips++;
    for (const mask of masks.slice(1)) {
      if (mask && !masks[0]) newWhole++;
      if (!mask && masks[0]) recoveredWhole++;
    }
  }
  return [
    whole,
    unsafe,
    alarms,
    sources.size,
    values.size,
    complete,
    flips,
    newWhole,
    recoveredWhole,
  ];
};
const groups = new Map<string, Group[]>();
for (const [index, row] of rows.entries()) {
  const a = first.records[index],
    b = second.records[index];
  if (!a || !b || a.violations || b.violations || a.nested || b.nested) continue;
  const [layout] = row.id.split("/");
  for (const label of ["all", "scenario-" + layout, "format-" + row.format]) {
    const pairs = groups.get(label) ?? [];
    pairs.push({ index, a, b });
    groups.set(label, pairs);
  }
}
const fields = [
  "Whole",
  "Unsafe",
  "Alarms",
  "Instances",
  "Values",
  "Complete",
  "Flips",
  "NewVsPlain",
  "RecoveredVsPlain",
];
console.log(
  [
    "group",
    "validPairs",
    ...fields.map((f) => "before" + f),
    ...fields.map((f) => "after" + f),
    "newWhole",
    "recoveredWhole",
    "newUnsafe",
    "resolvedUnsafe",
    "newAlarm",
    "clearedAlarm",
    "lost",
    "gained",
    "damaged",
    "restored",
  ].join(","),
);
for (const [label, pairs] of groups) {
  const subset = pairs.map((p) => rows[p.index]!);
  const corpus = digest(subset);
  const { delta } = desktopReport(
    subset,
    { ...first, corpus, records: pairs.map((p) => p.a) },
    { ...second, corpus, records: pairs.map((p) => p.b) },
  );
  console.log(
    [
      label,
      pairs.length,
      ...summaries(pairs, "a"),
      ...summaries(pairs, "b"),
      delta.newWhole,
      delta.recoveredWhole,
      delta.newUnsafe,
      delta.resolvedUnsafe,
      delta.newAlarm,
      delta.clearedAlarm,
      delta.lost,
      delta.gained,
      delta.damaged,
      delta.restored,
    ].join(","),
  );
}
