import type { Prediction } from "../climb/evaluate.ts";
import { digest } from "../climb/score.ts";
import type { ControlledCase } from "./coverage-delta.ts";

interface Span {
  sourceStart: number;
  sourceEnd: number;
}

const observe = (row: ControlledCase, entries: Prediction[], spans: Span[]) => {
  const target = row.controls?.[0] ?? row.gold[0]!;
  const end = row.input.indexOf("\nDEBUG flush ");
  const boundary = end === -1 ? row.input.indexOf("\nINFO full_name=") : end;
  if (boundary < target.end) throw new Error("Missing first message");
  const coverage = new Uint8Array(target.end - target.start);
  for (const span of spans) {
    if (span.sourceEnd <= target.start || span.sourceStart >= target.end) continue;
    coverage.fill(1, Math.max(0, span.sourceStart - target.start), span.sourceEnd - target.start);
  }
  return {
    id: row.id,
    first: digest(row.input.slice(0, boundary)),
    predictions: digest(entries.filter((entry) => entry.start < boundary)),
    touched: coverage.includes(1),
    full: !coverage.includes(0),
  };
};

const totals = () => ({
  pairs: 0,
  changedPredictions: 0,
  unrelatedTouched: 0,
  sharedTouched: 0,
  newTouch: 0,
  noLongerTouched: 0,
  newTouchSamePredictions: 0,
  gainedFull: 0,
  lostFull: 0,
});

// Each pair changes only the surname in the last line. Analyze matches on
// the first message separately from the whole-document coverage comparison.
export const distanceReport = () => {
  const groups: Record<string, ReturnType<typeof totals>> = {};
  let previous: ReturnType<typeof observe> | undefined;
  const record = (row: ControlledCase, entries: Prediction[], spans: Span[]) => {
    const current = observe(row, entries, spans);
    const [, , count, variant, arm] = row.id.split("/");
    if (!previous && arm === "0") {
      previous = current;
      return;
    }
    if (
      !previous ||
      arm !== "1" ||
      current.id.slice(0, -1) !== previous.id.slice(0, -1) ||
      current.first !== previous.first
    )
      throw new Error("Unpaired distance case " + row.id);
    const group = (groups[count + "/" + variant] ??= totals());
    group.pairs++;
    const changed = previous.predictions !== current.predictions;
    if (changed) group.changedPredictions++;
    if (previous.touched) group.unrelatedTouched++;
    if (current.touched) group.sharedTouched++;
    if (previous.touched && !current.touched) group.noLongerTouched++;
    if (!previous.touched && current.touched) {
      group.newTouch++;
      if (!changed) group.newTouchSamePredictions++;
    }
    if (!previous.full && current.full) group.gainedFull++;
    if (previous.full && !current.full) group.lostFull++;
    previous = undefined;
  };
  const summary = () => {
    if (previous) throw new Error("Incomplete distance pair");
    return groups;
  };
  return { record, summary };
};
