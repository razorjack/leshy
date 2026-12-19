/// <reference types="node" />
import { resolveConfig } from "../../src/core/config.ts";
import { scrub } from "../../src/core/engine.ts";
import { predict, restore, type Prediction } from "../climb/evaluate.ts";
import { digest, report, score } from "../climb/score.ts";
import { replayRuntime } from "./semantic-replay.ts";
import { separatorCases, separators, type SeparatorCase } from "./separators.ts";

const config = resolveConfig();
const mask = (length: number, spans: { start: number; end: number }[]) => {
  const bits = new Uint8Array(length);
  for (const { start, end } of spans) bits.fill(1, start, end);
  return bits.join("");
};

export const separatorMasks = (row: SeparatorCase, bits: string) => {
  const cells = bits.split("");
  for (const offset of row.dividers) cells.fill("", offset - 1, offset + 2);
  return { full: bits, cells: cells.join("") };
};

const resolveRecord = async (row: SeparatorCase, predictions: Prediction[]) => {
  const result = await scrub(row.input, {
    config,
    semantic: async () => restore(row.input, predictions),
  });
  const audit = report();
  score(audit, row, result);
  const blanket = audit.issues.some((issue) => issue.kind === "blanket");
  if (audit.counts.violations !== Number(blanket)) throw Error(row.id);
  const spans = result.replacements.map(({ sourceStart, sourceEnd }) => ({
    start: sourceStart,
    end: sourceEnd,
  }));
  return {
    output: digest(result),
    resolved: separatorMasks(row, mask(row.input.length, spans)),
    raw: separatorMasks(row, mask(row.input.length, predictions)),
    blanket,
  };
};

export const classifySwap = (
  original: string,
  changed: string,
  text: string,
  predictions: string,
) => {
  if (original === changed) {
    return text === original && predictions === original ? "stable" : "cancellation";
  }
  if (text === changed) return predictions === changed ? "either" : "textOnly";
  return predictions === changed ? "predictionsOnly" : "joint";
};

const pairCounts = () => ({
  pairs: 0,
  rawChanged: 0,
  resolvedChanged: 0,
  bothChanged: 0,
  stable: 0,
  cancellation: 0,
  either: 0,
  textOnly: 0,
  predictionsOnly: 0,
  joint: 0,
});

type RecordResult = Awaited<ReturnType<typeof resolveRecord>>;
type RecordRow = { row: SeparatorCase; predictions: Prediction[]; result: RecordResult };

const swap = async (
  pipe: RecordRow,
  other: RecordRow,
  counts: Record<string, ReturnType<typeof pairCounts>>,
) => {
  const text = await resolveRecord(other.row, pipe.predictions);
  const predictions = await resolveRecord(pipe.row, other.predictions);
  for (const view of ["full", "cells"] as const) {
    const original = pipe.result.resolved[view];
    const changed = other.result.resolved[view];
    const rawChanged = pipe.result.raw[view] !== other.result.raw[view];
    const outcome = classifySwap(
      original,
      changed,
      text.resolved[view],
      predictions.resolved[view],
    );
    const totals = (counts[other.row.format + "/" + view] ??= pairCounts());
    totals.pairs++;
    totals.rawChanged += Number(rawChanged);
    totals.resolvedChanged += Number(original !== changed);
    totals.bothChanged += Number(rawChanged && original !== changed);
    totals[outcome]++;
  }
  return digest([text.output, predictions.output]);
};

const totals = () => ({
  documents: 0,
  marked: 0,
  untouched: 0,
  partial: 0,
  full: 0,
  alarm: 0,
  divider: 0,
  bothDividers: 0,
  wholeLine: 0,
  blanket: 0,
});

const record = (
  counts: ReturnType<typeof totals>,
  row: SeparatorCase,
  bits: string,
  blanket = false,
) => {
  counts.documents++;
  counts.marked += row.gold.length;
  for (const mark of row.gold) {
    const value = bits.slice(mark.start, mark.end);
    if (!value.includes("1")) counts.untouched++;
    else if (value.includes("0")) counts.partial++;
    else counts.full++;
  }
  counts.alarm += Number(!row.gold.length && bits.includes("1"));
  const touched = row.dividers.filter((offset) => bits[offset] === "1").length;
  counts.divider += Number(touched > 0);
  counts.bothDividers += Number(touched === row.dividers.length);
  counts.wholeLine += Number(!bits.includes("0"));
  counts.blanket += Number(blanket);
};

type Infer = (input: string, index: number) => Promise<Prediction[] | null>;

export const separatorStudy = async (split: "development" | "transfer", infer: Infer) => {
  const rows = separatorCases(split);
  const treatments: Record<string, ReturnType<typeof totals>> = {};
  const pairs: Record<string, ReturnType<typeof pairCounts>> = {};
  const raw: string[] = [],
    outputs: string[] = [],
    crossed: string[] = [];
  const group: RecordRow[] = [];
  for (const [index, row] of rows.entries()) {
    const predictions = await infer(row.input, index);
    if (!predictions) throw Error(row.id);
    const result = await resolveRecord(row, predictions);
    raw.push(digest(predictions));
    outputs.push(result.output);
    const role = row.id.split("/").at(-2)!;
    const key = role + "/" + row.format;
    record((treatments[key + "/raw"] ??= totals()), row, result.raw.full);
    record((treatments[key + "/resolved"] ??= totals()), row, result.resolved.full, result.blanket);
    if (role === "address") continue;
    group.push({ row, predictions, result });
    if (group.length !== Object.keys(separators).length) continue;
    const pipe = group.find((item) => item.row.format === "pipe")!;
    for (const other of group) {
      if (other !== pipe) crossed.push(await swap(pipe, other, pairs));
    }
    group.length = 0;
  }
  if (group.length) throw Error("Incomplete separator group");
  return {
    split,
    corpus: digest(rows),
    predictions: digest(raw),
    outputs: digest(outputs),
    crossed: digest(crossed),
    treatments,
    pairs,
  };
};

if (import.meta.main) {
  const [backend, split, ...extra] = process.argv.slice(2);
  if (
    (backend !== "wasm" && backend !== "demo-wasm") ||
    (split !== "development" && split !== "transfer") ||
    extra.length
  )
    throw Error("Expected wasm or demo-wasm and development or transfer");
  const { infer, release } = await replayRuntime(backend);
  try {
    const report = await separatorStudy(split, (input) => predict(input, infer));
    console.log(JSON.stringify({ backend, ...report }, null, 2));
  } finally {
    await release?.();
  }
}
