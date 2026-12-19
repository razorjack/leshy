import type { ScrubResult } from "../../src/core/types.ts";
import { digest, report, score } from "../climb/score.ts";
import { pairedChanges } from "./coverage-delta.ts";
import type { PrintedRecord } from "./node-records.ts";

type Field = PrintedRecord["gold"][number];
const coverage = () => ({
  fields: 0,
  full: 0,
  missed: 0,
  partial: 0,
  exact: 0,
  comparable: 0,
  sameFake: 0,
});
const totals = () => ({
  documents: 0,
  clean: 0,
  alarms: 0,
  incomplete: 0,
  broken: 0,
  parseFailures: 0,
  schemaChanges: 0,
  controls: 0,
  touched: 0,
  violations: 0,
  kinds: {} as Record<string, ReturnType<typeof coverage>>,
});
type Counts = ReturnType<typeof totals>;

const parsed = (format: string, input: string) => {
  if (format.endsWith("-json")) {
    const value: unknown = JSON.parse(input);
    if (
      !value ||
      typeof value !== "object" ||
      !("detail" in value) ||
      typeof value.detail !== "string"
    )
      return undefined;
    return Object.keys(value);
  }
  let text = input;
  if (format.startsWith("wrapped")) {
    for (let i = Number(format.at(-1)); i > 0; i--) {
      const layer: unknown = JSON.parse(text);
      if (
        !layer ||
        typeof layer !== "object" ||
        !("payload" in layer) ||
        typeof layer.payload !== "string" ||
        Object.keys(layer).length !== 1
      )
        return undefined;
      text = layer.payload;
    }
  }
  const value: unknown = JSON.parse(text);
  if (
    !Array.isArray(value) ||
    value.some((row) => !row || typeof row !== "object" || Array.isArray(row))
  )
    return undefined;
  return value.map((row) => Object.keys(row));
};

export const layerIssue = (row: PrintedRecord, output: string) => {
  if (!row.format.includes("json") && !row.format.startsWith("wrapped")) return undefined;
  const expected = parsed(row.format, row.input);
  if (!expected) throw Error("Unexpected input structure for " + row.id);
  try {
    const actual = parsed(row.format, output);
    return JSON.stringify(expected) === JSON.stringify(actual) ? undefined : "schema";
  } catch (error) {
    if (error instanceof SyntaxError) return "syntax";
    throw error;
  }
};

const exact = (field: Field, result: ScrubResult) =>
  result.replacements.find(
    (edit) => edit.sourceStart === field.start && edit.sourceEnd === field.end,
  )?.fake;

const observe = (row: PrintedRecord, result: ScrubResult, reference: (string | undefined)[]) => {
  const stats = report();
  score(stats, row, result);
  const spans = result.replacements;
  const mask = new Uint8Array(row.input.length);
  for (const edit of spans) mask.fill(1, edit.sourceStart, edit.sourceEnd);
  const issue = layerIssue(row, result.output);
  const broken = issue !== undefined;
  const controls = row.controls.map(({ start, end }) => mask.subarray(start, end).includes(1));
  const marks = row.gold.map((field, index) => {
    const { start, end } = field;
    const bits = mask.subarray(start, end);
    const fake = exact(field, result);
    const baseline = reference[index];
    return { type: field.type, full: !bits.includes(0), missed: !bits.includes(1), fake, baseline };
  });
  const record = (counts: Counts) => {
    counts.documents++;
    if (!marks.length) {
      counts.clean++;
      if (spans.length) counts.alarms++;
    }
    if (marks.some((mark) => !mark.full)) counts.incomplete++;
    if (broken) counts.broken++;
    if (issue === "syntax") counts.parseFailures++;
    if (issue === "schema") counts.schemaChanges++;
    counts.violations += stats.counts.violations;
    counts.controls += controls.length;
    counts.touched += controls.filter(Boolean).length;
    for (const mark of marks) {
      const count = (counts.kinds[mark.type] ??= coverage());
      count.fields++;
      if (mark.full) count.full++;
      else if (mark.missed) count.missed++;
      else count.partial++;
      if (mark.fake === undefined) continue;
      count.exact++;
      if (mark.baseline === undefined) continue;
      count.comparable++;
      if (mark.baseline === mark.fake) count.sameFake++;
    }
  };
  return {
    record,
    controls,
    broken,
    issue,
    output: digest(result),
    spans,
    unsafe: marks.some((mark) => !mark.full),
  };
};

const group = () => ({
  before: totals(),
  after: totals(),
  changes: pairedChanges(),
  newBroken: 0,
  newParseFailures: 0,
  newSchemaChanges: 0,
  repaired: 0,
  newControls: 0,
  restoredControls: 0,
});
export const printedReport = () => {
  const groups: Record<string, ReturnType<typeof group>> = {};
  let reference:
    | { id: string; before: (string | undefined)[]; after: (string | undefined)[] }
    | undefined;
  const record = (row: PrintedRecord, before: ScrubResult, after: ScrubResult) => {
    const id = row.id.slice(0, row.id.lastIndexOf("/"));
    if (row.format === "json")
      reference = {
        id,
        before: row.gold.map((field) => exact(field, before)),
        after: row.gold.map((field) => exact(field, after)),
      };
    if (!reference || reference.id !== id) throw Error("Missing compact JSON for " + row.id);
    const a = observe(row, before, reference.before),
      b = observe(row, after, reference.after);
    const counts = (groups[row.format] ??= group());
    a.record(counts.before);
    b.record(counts.after);
    counts.changes.record(row, a, b);
    if (!a.broken && b.broken) counts.newBroken++;
    if (a.issue !== "syntax" && b.issue === "syntax") counts.newParseFailures++;
    if (a.issue !== "schema" && b.issue === "schema") counts.newSchemaChanges++;
    if (a.broken && !b.broken) counts.repaired++;
    for (const [index, touched] of a.controls.entries()) {
      if (!touched && b.controls[index]) counts.newControls++;
      if (touched && !b.controls[index]) counts.restoredControls++;
    }
    return { before: a.output, after: b.output };
  };
  const summary = () =>
    Object.fromEntries(
      Object.entries(groups).map(([name, value]) => [
        name,
        { ...value, changes: value.changes.counts },
      ]),
    );
  return { record, summary };
};
