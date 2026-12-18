import type { Span } from "../../types.ts";

/**
 * A log repeats a few templates thousands of times with other digits in them.
 * The model reads the first line of each template, and its findings are copied
 * to the others, where the same words sit at shifted offsets.
 *
 * Short lines are kept: a brace or a `"status": "open",` line is the context
 * the model needs to read its neighbours.
 */
const MIN_TEMPLATE_LENGTH = 40;

interface Line {
  /** Offset in the original input. */
  start: number;
  text: string;
}

interface UniqueLine extends Line {
  /** Offset in the condensed text. */
  condensedStart: number;
  repeats: Line[];
}

export interface CondensedText {
  text: string;
  /** Findings in the condensed text, placed on every line they stand for. */
  expand: (spans: Span[]) => Span[];
}

const splitLines = (input: string): Line[] =>
  Array.from(input.matchAll(/[^\n]*(?:\n|$)/g), (match) => ({
    start: match.index,
    text: match[0],
  })).filter((line) => line.text !== "");

const templateOf = (text: string): string => text.trimEnd().replace(/\d+/g, "0");

/** Ends of every digit run and of the text between runs. */
const boundaries = (text: string): number[] => {
  const offsets = [0];
  for (const run of text.matchAll(/\d+/g)) offsets.push(run.index, run.index + run[0].length);
  offsets.push(text.length);
  return offsets;
};

/** Same position in a line of the same template whose numbers differ in length. */
const translate = (offset: number, from: number[], to: number[], edge: "start" | "end"): number => {
  const next = from.findIndex((boundary) => boundary >= offset);
  if (from[next] === offset) return to[next]!;
  // An even boundary closes a digit run. A subtoken of a longer
  // number can disappear on a shorter row. If the width changes, cover
  // the entire target number instead of guessing corresponding digits.
  const sourceWidth = from[next]! - from[next - 1]!;
  const targetWidth = to[next]! - to[next - 1]!;
  if (next % 2 === 0 && sourceWidth !== targetWidth)
    return edge === "start" ? to[next - 1]! : to[next]!;
  return Math.min(to[next]!, to[next - 1]! + offset - from[next - 1]!);
};

const placeOn = (span: Span, source: Line, target: Line, input: string): Span => {
  const from = boundaries(source.text);
  const to = boundaries(target.text);
  const start = target.start + translate(span.start, from, to, "start");
  const end = target.start + translate(span.end, from, to, "end");
  return { ...span, start, end, text: input.slice(start, end) };
};

/** The part of a span inside one line, relative to that line. */
const clip = (span: Span, line: UniqueLine): Span | undefined => {
  const start = Math.max(span.start - line.condensedStart, 0);
  const end = Math.min(span.end - line.condensedStart, line.text.length);
  return start < end ? { ...span, start, end } : undefined;
};

/** Findings sorted by start, each copied to the lines that share its template. */
const placeOnRepeats = (unique: UniqueLine[], spans: Span[], input: string): Span[] => {
  const sorted = [...spans].sort((left, right) => left.start - right.start);
  const longest = Math.max(0, ...sorted.map((span) => span.end - span.start));
  const placed: Span[] = [];
  let first = 0;
  for (const line of unique) {
    while (first < sorted.length && sorted[first]!.start + longest <= line.condensedStart) first++;
    const lineEnd = line.condensedStart + line.text.length;
    for (let index = first; index < sorted.length && sorted[index]!.start < lineEnd; index++) {
      const clipped = clip(sorted[index]!, line);
      if (!clipped) continue;
      for (const target of [line, ...line.repeats]) {
        const placedSpan = placeOn(clipped, line, target, input);
        if (placedSpan.start < placedSpan.end) placed.push(placedSpan);
      }
    }
  }
  return placed;
};

export const condense = (input: string): CondensedText => {
  const byTemplate = new Map<string, UniqueLine>();
  const unique: UniqueLine[] = [];
  let text = "";
  for (const line of splitLines(input)) {
    const template = line.text.length >= MIN_TEMPLATE_LENGTH ? templateOf(line.text) : undefined;
    const known = template === undefined ? undefined : byTemplate.get(template);
    if (known) {
      known.repeats.push(line);
      continue;
    }
    const added = { ...line, condensedStart: text.length, repeats: [] };
    unique.push(added);
    text += line.text;
    if (template !== undefined) byTemplate.set(template, added);
  }
  if (text.length === input.length) return { text: input, expand: (spans) => spans };
  return { text, expand: (spans) => placeOnRepeats(unique, spans, input) };
};
