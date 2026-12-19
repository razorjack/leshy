import { digest } from "../climb/score.ts";
import { businessCases } from "./business.ts";
import { canonicalCases } from "./canonical.ts";
import { diagnosticCases } from "./diagnostics.ts";
import { echoCases } from "./echoes.ts";
import { homonymCases } from "./homonyms.ts";
import { precisionCases, type PrecisionCase } from "./precision.ts";
import { qualifiedCases } from "./qualified.ts";
import { statusCases } from "./statuses.ts";

const suites = {
  business: businessCases,
  canonical: canonicalCases,
  diagnostics: diagnosticCases,
  echoes: echoCases,
  homonyms: homonymCases,
  precision: precisionCases,
  qualified: qualifiedCases,
  statuses: statusCases,
};

const opening = "\x1b[38;2;184;82;45m";
const closing = "\x1b[39m";

// Keep each sensitive span contiguous. Alternate highlighting a value
// with highlighting nearby syntax, as in a colorized console dump.
const highlight = (row: PrecisionCase, suite: string, index: number): PrecisionCase => {
  const clean = row.controls.filter(
    ({ start, end }) =>
      start < end && row.gold.every((mark) => mark.end <= start || mark.start >= end),
  );
  const preferred = index % 2 ? clean[0] : row.gold[0];
  const { start, end } = preferred ??
    row.gold[0] ??
    clean[0] ?? { start: 0, end: row.input.length };
  const input =
    row.input.slice(0, start) +
    opening +
    row.input.slice(start, end) +
    closing +
    row.input.slice(end);
  const position = (i: number) =>
    i + (i >= start ? opening.length : 0) + (i >= end ? closing.length : 0);
  const move = <T extends { start: number; end: number }>(range: T) => ({
    ...range,
    start: position(range.start),
    end: position(range.end - 1) + 1,
  });
  return {
    id: suite + "/" + row.id,
    format: suite,
    input,
    gold: row.gold.map(move),
    controls: row.controls.filter((c) => c.start < c.end).map(move),
  };
};

export const highlightCases = (): PrecisionCase[] =>
  Object.entries(suites).flatMap(([suite, generate]) => {
    const ordered = generate("explore")
      .map((row) => ({ row, order: digest([suite, row.id]) }))
      .sort((a, b) => Number(a.order > b.order) - Number(a.order < b.order));
    return ordered.slice(0, 1536).map(({ row }, i) => highlight(row, suite, i));
  });
