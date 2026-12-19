import type { Case } from "../climb/data.ts";

type Span = { sourceStart: number; sourceEnd: number };
export type ControlledCase = Case & { controls?: { start: number; end: number }[] };

const coverage = (length: number, spans: Span[]) => {
  const mask = new Uint8Array(length);
  for (const span of spans) mask.fill(1, span.sourceStart, span.sourceEnd);
  return mask;
};

// Compare at the same source offsets. A gain in a second mention must not
// cancel out a loss in the first, even when both refer to the same person.
export const coverageDelta = (row: ControlledCase, before: Span[], after: Span[]) => {
  const old = coverage(row.input.length, before);
  const next = coverage(row.input.length, after);
  const sensitive = new Uint8Array(row.input.length);
  for (const mark of row.gold) sensitive.fill(1, mark.start, mark.end);
  let lost = 0,
    gained = 0,
    damaged = 0,
    restored = 0;
  for (let index = 0; index < old.length; index++) {
    if (old[index] === next[index]) continue;
    if (sensitive[index]) {
      if (old[index]) lost++;
      else gained++;
    } else if (old[index]) restored++;
    else damaged++;
  }
  return { lost, gained, damaged, restored };
};

export const touchedControl = (row: ControlledCase, spans: Span[]) =>
  row.gold.length > 0 &&
  !!row.controls?.some(({ start, end }) =>
    spans.some(({ sourceStart, sourceEnd }) => sourceStart < end && start < sourceEnd),
  );
