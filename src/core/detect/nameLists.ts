import type { Span } from "../types.ts";
import { isDisplayName } from "./names.ts";
import { intersects, sortMerged } from "./ranges.ts";

const DIVIDER = / [/·-] /u;

// A firm or street can contain several personal names inside one field.
const standalone = (input: string, span: Span) => {
  if (span.end < input.length && !/[\r\n]/.test(input[span.end]!)) return false;
  if (!span.start) return true;
  if (!/[\r\n]/.test(input[span.start - 1]!)) return false;
  let previous = span.start - 1;
  while (previous >= 0 && /\s/.test(input[previous]!)) previous--;
  return previous < 0 || !/[:=]/.test(input[previous]!);
};

const isList = (span: Span) =>
  span.source === "semantic" &&
  span.type === "person" &&
  !span.name &&
  !span.validated &&
  DIVIDER.test(span.text);

// Joining fragments can turn an entire list of people into one replacement.
// Split after acceptance so weaker predictions retain their coverage.
export const separateNames = (
  input: string,
  spans: Span[],
  predictions: Span[],
  keep: string[],
) => {
  if (predictions.length < 3 || !spans.some(isList)) return spans;
  const people = new Map<number, Span>();
  for (const hit of predictions) {
    if (hit.type === "person" && !hit.name && !hit.validated && isDisplayName(hit.text))
      people.set(hit.start, hit);
  }
  if (people.size < 3) return spans;
  const covered = sortMerged(predictions);
  const kept = new Set(keep);
  return spans.flatMap((span) => {
    if (!isList(span) || !standalone(input, span)) return [span];
    const separator = span.text.match(DIVIDER)![0];
    const parts = span.text.split(separator);
    if (parts.length < 3) return [span];
    let start = span.start;
    const names: Span[] = [];
    for (const part of parts) {
      const match = people.get(start);
      if (!match || match.text !== part || kept.has(part)) return [span];
      names.push(match);
      if (match.end === span.end) break;
      start = match.end + separator.length;
      if (intersects(covered, { start: match.end, end: start })) return [span];
    }
    return names;
  });
};
