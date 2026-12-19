import type { Replacement } from "../../src/core/types.ts";
import type { OwnerRow } from "./record-owners.ts";
import { coverageDelta } from "./coverage-delta.ts";

type Edit = Pick<Replacement, "sourceStart" | "sourceEnd" | "fake">;

const exact = (range: OwnerRow["target"], edits: Edit[]) =>
  edits
    .find((edit) => edit.sourceStart === range.start && edit.sourceEnd === range.end)
    ?.fake.toLowerCase();

const word = (range: OwnerRow["target"], row: OwnerRow, edits: Edit[]) => {
  const words = exact(range, edits)?.split(/\s+/);
  if (words?.length !== 2) return;
  return words[row.part === "first" ? 0 : 1];
};

const link = (row: OwnerRow, edits: Edit[]) => {
  const reference = exact(row.target, edits);
  const local = word(row.local, row, edits),
    remote = word(row.remote, row, edits);
  if (!reference || !local || !remote) return "unscored";
  if (reference === local) return reference === remote ? "both" : "local";
  return reference === remote ? "remote" : "neither";
};

const states = () => ({ local: 0, remote: 0, neither: 0, both: 0, unscored: 0 });
const totals = () => ({
  documents: 0,
  differentOutputs: 0,
  lost: 0,
  gained: 0,
  damaged: 0,
  restored: 0,
  before: states(),
  after: states(),
  lostLocal: 0,
  newLocal: 0,
  lostRemote: 0,
  newRemote: 0,
  newTechnicalLinks: 0,
  orderPairs: 0,
  beforeSpellingChanges: 0,
  afterSpellingChanges: 0,
  beforeSwitches: 0,
  afterSwitches: 0,
});

type Counts = ReturnType<typeof totals>;

const dimensions = (row: OwnerRow) => [
  "all",
  "part/" + row.part,
  "order/" + row.order,
  "layout/" + row.layout,
  "name/" + row.id.split("/")[0],
];

const annotation = (row: OwnerRow) => {
  const ranges = [row.local, row.remote];
  if (row.role !== "technical") ranges.push(row.target);
  const gold = ranges
    .sort((a, b) => a.start - b.start)
    .map((range) => ({ ...range, type: "person" }));
  return { id: row.id, input: row.input, format: row.layout, gold };
};

export type OwnerEdit = { edits: Edit[]; output: string };
export type OwnerObservation = { row: OwnerRow; before: OwnerEdit; after: OwnerEdit };

const measure = ({ row, before, after }: OwnerObservation) => {
  const delta = coverageDelta(annotation(row), before.edits, after.edits);
  const old = link(row, before.edits),
    next = link(row, after.edits);
  const different = before.output !== after.output;
  const linked = (state: string) => state === "local" || state === "remote" || state === "both";
  const record = (counts: Counts) => {
    counts.documents++;
    if (different) counts.differentOutputs++;
    counts.lost += delta.lost;
    counts.gained += delta.gained;
    counts.damaged += delta.damaged;
    counts.restored += delta.restored;
    counts.before[old]++;
    counts.after[next]++;
    if (old === "local" && next !== "local") counts.lostLocal++;
    if (old !== "local" && next === "local") counts.newLocal++;
    if (old === "remote" && next !== "remote") counts.lostRemote++;
    if (old !== "remote" && next === "remote") counts.newRemote++;
    if (row.role === "technical" && !linked(old) && linked(next)) counts.newTechnicalLinks++;
  };
  return {
    record,
    old,
    next,
    prior: exact(row.target, before.edits),
    current: exact(row.target, after.edits),
  };
};

const switched = (a: string, b: string) =>
  (a === "local" && b === "remote") || (a === "remote" && b === "local");

export const ownerReport = () => {
  const groups: Record<string, Counts> = {};
  const group = (row: OwnerRow, dimension: string) =>
    (groups[[row.role, row.relation, dimension].join("/")] ??= totals());
  const add = (entry: OwnerObservation) => {
    const result = measure(entry);
    for (const dimension of dimensions(entry.row)) result.record(group(entry.row, dimension));
    return result;
  };
  const record = (left: OwnerObservation, right: OwnerObservation) => {
    if (left.row.order !== "before" || left.row.id.replace(/\/before$/, "/after") !== right.row.id)
      throw Error("Expected the same records in reversed order");
    const a = add(left),
      b = add(right);
    for (const dimension of dimensions(left.row)) {
      if (dimension.startsWith("order/")) continue;
      const counts = group(left.row, dimension);
      counts.orderPairs++;
      if (a.prior !== b.prior) counts.beforeSpellingChanges++;
      if (a.current !== b.current) counts.afterSpellingChanges++;
      if (switched(a.old, b.old)) counts.beforeSwitches++;
      if (switched(a.next, b.next)) counts.afterSwitches++;
    }
  };
  return { groups, record };
};
