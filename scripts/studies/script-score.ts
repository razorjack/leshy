import type { Replacement } from "../../src/core/types.ts";
import type { ControlledCase } from "./coverage-delta.ts";

const segmenter = new Intl.Segmenter("en", { granularity: "grapheme" });
const totals = () => ({
  documents: 0,
  incompleteDeclarations: 0,
  references: 0,
  full: 0,
  partial: 0,
  missed: 0,
  comparable: 0,
  sameWord: 0,
  controls: 0,
  touched: 0,
  splitClusters: 0,
});
type Counts = ReturnType<typeof totals>;
type Range = { start: number; end: number };
type Edit = Pick<Replacement, "sourceStart" | "sourceEnd" | "fake">;

const exact = (range: Range, edits: Edit[]) =>
  edits.find((edit) => edit.sourceStart === range.start && edit.sourceEnd === range.end)?.fake;

const observe = (row: ControlledCase, edits: Edit[]) => {
  const [, , , , position, , order] = row.id.split("/");
  const control = row.controls?.[0];
  const declaration = row.gold[control || order === "before" ? 0 : 1]!;
  const mention = control ?? row.gold[order === "before" ? 1 : 0]!;
  const mask = new Uint8Array(row.input.length);
  const boundaries = new Set([0, row.input.length]);
  for (const { index } of segmenter.segment(row.input)) boundaries.add(index);
  for (const { sourceStart, sourceEnd } of edits) mask.fill(1, sourceStart, sourceEnd);
  const split = edits.some(
    (edit) => !boundaries.has(edit.sourceStart) || !boundaries.has(edit.sourceEnd),
  );
  const incomplete = mask.subarray(declaration.start, declaration.end).includes(0);
  const value = mask.subarray(mention.start, mention.end);
  const declared = exact(declaration, edits)?.split(/\s+/);
  const actual = exact(mention, edits);
  const comparable = declared?.length === 2 && actual !== undefined;
  const same = comparable && declared[Number(position)]!.toLowerCase() === actual.toLowerCase();
  return (counts: Counts) => {
    counts.documents++;
    if (incomplete) counts.incompleteDeclarations++;
    if (split) counts.splitClusters++;
    if (control) {
      counts.controls++;
      if (value.includes(1)) counts.touched++;
      return;
    }
    counts.references++;
    if (!value.includes(1)) counts.missed++;
    else if (value.includes(0)) counts.partial++;
    else counts.full++;
    if (comparable) counts.comparable++;
    if (same) counts.sameWord++;
  };
};

export const scriptReport = () => {
  const groups: Record<string, Counts> = {};
  const record = (row: ControlledCase, edits: Edit[]) => {
    const [, script, , , , , , form] = row.id.split("/");
    if (!script || !form) throw new Error("Missing script or encoding");
    const add = observe(row, edits);
    for (const key of ["all", script + "/" + form]) add((groups[key] ??= totals()));
  };
  return { record, groups };
};

// A repaired cluster can consume extra UTF-16 units without changing
// which user-perceived characters were already touched.
export const scriptChanges = () => {
  const counts = {
    newControlClusters: 0,
    oldControlClustersRestored: 0,
    repairedDocuments: 0,
    newlySplitDocuments: 0,
  };
  const record = (row: ControlledCase, before: Edit[], after: Edit[]) => {
    const touched = (edits: Edit[], start: number, end: number) =>
      edits.some((edit) => edit.sourceStart < end && edit.sourceEnd > start);
    const cuts = (edits: Edit[], start: number, end: number) =>
      edits.some(
        (edit) =>
          (edit.sourceStart > start && edit.sourceStart < end) ||
          (edit.sourceEnd > start && edit.sourceEnd < end),
      );
    let priorSplit = false,
      nextSplit = false;
    for (const { index: start, segment } of segmenter.segment(row.input)) {
      const end = start + segment.length;
      priorSplit ||= cuts(before, start, end);
      nextSplit ||= cuts(after, start, end);
      if (!row.controls?.some((part) => start < part.end && end > part.start)) continue;
      const prior = touched(before, start, end),
        next = touched(after, start, end);
      if (!prior && next) counts.newControlClusters++;
      if (prior && !next) counts.oldControlClustersRestored++;
    }
    if (priorSplit && !nextSplit) counts.repairedDocuments++;
    if (!priorSplit && nextSplit) counts.newlySplitDocuments++;
  };
  return { record, counts };
};
