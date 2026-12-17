import type { Detector, Span } from "../types.ts";
import { TIMESTAMP } from "../preserve.ts";
import { frameRanges, isCodeName } from "./codeNoise.ts";
import { isSpeaker } from "./names.ts";
import { intersects, sortMerged, subtract, type Range } from "./ranges.ts";

/** Field names, markup and placeholders: text that names a value but is never one. */
const SYNTAX =
  /https?:\/\/[^\s/?"']+|["'][\p{L}\d_.[\]-]+["']\s*[:=]|(?:^|[?&\s])[\w.%[\]-]+(?==)|<\/?[\w:-]+>|\$\d+\b/gu;

const syntaxRanges = (input: string, recordSyntax: Range[]): Range[] => {
  const matches = Array.from(input.matchAll(SYNTAX), (match) => ({
    start: match.index,
    end: match.index + match[0].length,
  }));
  return sortMerged([...recordSyntax, ...frameRanges(input), ...matches]);
};

/**
 * The model ignores line breaks and tabs, so it can join the last header of a
 * CSV to the first cell of the next row. One span per cell keeps them apart.
 */
const splitCells = (span: Span, input: string): Span[] => {
  if (!/[\r\n\t]/.test(span.text)) return [span];
  return Array.from(span.text.matchAll(/[^\r\n\t]+/g), (cell) => {
    const start = span.start + cell.index;
    const end = start + cell[0].length;
    return { ...span, start, end, text: input.slice(start, end) };
  });
};

/** A cut next to syntax leaves its quotes and separators on the value. */
const EDGE = /^[\s"'`,;:=|()<>[\]{}]+|[\s"'`,;:=|(<>[\]{}]+$/g;

const trimSyntax = (span: Span, syntax: Range[], input: string): Span[] => {
  if (!intersects(syntax, span)) return [span];
  const values: Span[] = [];
  for (const range of subtract(syntax, span)) {
    const raw = input.slice(range.start, range.end);
    const text = raw.replace(EDGE, "");
    if (!/\p{L}{2}/u.test(text)) continue;
    const start = range.start + raw.indexOf(text);
    values.push({ ...span, start, end: start + text.length, text });
  }
  return values;
};

const FIXED_PHRASE = /^(?:cache (?:hit|miss)|bad request|access denied|server error|agent: ok)$/i;
const RETRY_COUNT = /^(?:retry|attempt|backoff)(?: #?\d+)?$/i;
const BARE_LITERAL = /^(?:null|true|false|nil|undefined)$/i;
const COORDINATE = /^[,\s+-]*\d+(?:\.\d+)?(?:\s*,\s*-?\d+(?:\.\d+)?)?$/;

const isNoise = (span: Span, input: string): boolean => {
  const { text } = span;
  const before = input.slice(Math.max(0, span.start - 10), span.start);
  if (FIXED_PHRASE.test(text)) return true;
  if (RETRY_COUNT.test(text) && /: *$/.test(before.slice(-2))) return true;
  if (BARE_LITERAL.test(text) && !/["']$/.test(before)) return true;
  if (/["[\]{}<>]/.test(text)) return true;
  if (COORDINATE.test(text) && /[:,[]\s*$/.test(before)) return true;
  return TIMESTAMP.test(text) || /^\d+$/.test(text);
};

const isFieldName = (span: Span, input: string): boolean =>
  !isSpeaker(span, input) && /^["']?\s*(?::|=>|=)/.test(input.slice(span.end, span.end + 5));

/** Types only structural detectors own: the model's guess needs a match under it. */
const corroboratedTypes = (detectors: Detector[]): Set<string> => {
  const enabled = detectors.filter((detector) => detector.enabled);
  const semanticTypes = new Set(
    enabled.filter((detector) => detector.kind === "semantic").map((detector) => detector.type),
  );
  return new Set(
    enabled.map((detector) => detector.type).filter((type) => !semanticTypes.has(type)),
  );
};

interface SemanticContext {
  input: string;
  recordSyntax: Range[];
}

/**
 * Model output the rules know better than to trust: pure timestamps and bare
 * numbers, spans in key position (right before `:`, `=>` or `=`), and — for
 * types the model does not own (email, phone, ip…) — a lone guess with no
 * structural match under it. Types with a semantic owner (person, address,
 * org) trust the model outright. A span that only touches syntax is trimmed
 * instead of dropped, so the value next to the syntax stays covered.
 */
export const filterSemantic = (
  semantic: Span[],
  structural: Span[],
  detectors: Detector[],
  { input, recordSyntax }: SemanticContext,
): Span[] => {
  if (semantic.length === 0) return [];
  const uncertainTypes = corroboratedTypes(detectors);
  const structuralRegions = sortMerged(structural);
  const syntax = syntaxRanges(input, recordSyntax);

  return semantic
    .flatMap((span) => splitCells(span, input))
    .flatMap((span) => trimSyntax(span, syntax, input))
    .filter((span) => {
      if (isNoise(span, input) || isCodeName(span, input)) return false;
      if (isFieldName(span, input)) return false;
      if (uncertainTypes.has(span.type)) return intersects(structuralRegions, span);
      return true;
    });
};

/** `Żaneta Grudzień`, `Krystian Żurawski, Koper s.c.` */
const BESIDE = /^,? $/;

/**
 * Drops model guesses too weak to stand alone. A confident span right beside
 * one shows that the text is about a person or a place there, so it stays.
 * Expects merged spans sorted by start.
 */
export const dropWeakGuesses = (spans: Span[], input: string, detectors: Detector[]): Span[] => {
  const cutoffs = new Map<string, number>();
  for (const detector of detectors) {
    if (detector.kind === "semantic") cutoffs.set(detector.id, detector.loneThreshold ?? 0);
  }
  const isWeak = (span: Span): boolean =>
    span.source === "semantic" && span.score < (cutoffs.get(span.detector) ?? 0);

  return spans.filter((span, index) => {
    if (!isWeak(span)) return true;
    const previous = spans[index - 1];
    const next = spans[index + 1];
    if (previous && !isWeak(previous) && BESIDE.test(input.slice(previous.end, span.start)))
      return true;
    return next !== undefined && !isWeak(next) && BESIDE.test(input.slice(span.end, next.start));
  });
};
