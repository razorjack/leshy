import { isLineTime } from "./logTime.ts";
import { statusRanges } from "./statusMessages.ts";
import { operationalRanges } from "./operational.ts";
import type { KeyValue } from "./keyContext.ts";
import type { Detector, Span } from "../types.ts";
import { TIMESTAMP } from "../preserve.ts";
import { frameRanges, isCodeName } from "./codeNoise.ts";
import { hasLegalForm, TRADING_PARTY } from "./companies.ts";
import { isKnownPerson, isSpeaker } from "./names.ts";
import { isGivenName } from "../generate/givenNames.ts";
import { intersects, sortMerged, subtract, type Range } from "./ranges.ts";

/** Field names, markup and placeholders: text that names a value but is never one. */
const SYNTAX =
  /https?:\/\/[^\s/?"']+|["'][\p{L}\d_.[\]-]+["']\s*[:=]|(?:^|[?&\s])[\w.%[\]-]+(?==)|<\/?[\w:-]+>|\$\d+\b/gu;

const syntaxRanges = (
  input: string,
  recordSyntax: Range[],
  parties: Range[],
  fields: KeyValue[],
): Range[] => {
  const matches = Array.from(input.matchAll(SYNTAX), (match) => ({
    start: match.index,
    end: match.index + match[0].length,
  }));
  const labels = [...operationalRanges(input, fields), ...statusRanges(input)];
  const controls = labels.filter((range) => !intersects(parties, range));
  return sortMerged([...recordSyntax, ...frameRanges(input), ...controls, ...matches]);
};

// A token can start at the n of a JSON newline or end at the backslash.
// Keep delimiters intact and include the full character for Unicode escapes.
const alignEscapes = (spans: Span[], input: string): Span[] => {
  if (!input.includes("\\") || !/^\s*[[{"]/.test(input)) return spans;
  const starts = new Map<number, number>();
  const ends = new Map<number, number>();
  for (const escape of input.matchAll(/\\(?:["\\/bfnrt]|u[\da-fA-F]{4})/g)) {
    const left = escape.index;
    const right = left + escape[0].length;
    const unicode = escape[0].length === 6;
    for (let offset = left + 1; offset < right; offset++) {
      starts.set(offset, unicode ? left : right);
      ends.set(offset, unicode ? right : left);
    }
  }
  if (!starts.size) return spans;
  return spans.flatMap((span) => {
    const start = starts.get(span.start) ?? span.start;
    const end = ends.get(span.end) ?? span.end;
    if (start >= end) return [];
    if (start === span.start && end === span.end) return [span];
    return [{ ...span, start, end, text: input.slice(start, end) }];
  });
};

// Model spans can cross table cells and transition arrows. Keep both
// values at the original score, without replacing the transition itself.
const CELL_BREAK = /[\r\n\t→←↔⇒⇐⟶]|<[-=]>|<-|->/g;

const splitCells = (span: Span, input: string): Span[] => {
  const values: Span[] = [];
  let offset = 0;
  const append = (end: number) => {
    const raw = input.slice(span.start + offset, span.start + end);
    const text = raw.trim();
    if (!text) return;
    const start = span.start + offset + raw.indexOf(text);
    values.push({ ...span, start, end: start + text.length, text });
  };
  for (const separator of span.text.matchAll(CELL_BREAK)) {
    append(separator.index);
    offset = separator.index + separator[0].length;
  }
  if (!offset) return [span];
  append(span.text.length);
  return values;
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

  if (RETRY_COUNT.test(text) && /: *$/.test(before.slice(-2))) return true;
  if (BARE_LITERAL.test(text) && !/["']$/.test(before)) return true;
  if (/["[\]{}<>]/.test(text)) return true;
  if (COORDINATE.test(text) && /[:,[]\s*$/.test(before)) return true;
  return TIMESTAMP.test(text) || isLineTime(input, span.start, text) || /^\d+$/.test(text);
};

const isFieldName = (span: Span, input: string): boolean =>
  !isSpeaker(span, input) && /^["']?\s*(?::|=>|=)/.test(input.slice(span.end, span.end + 5));

/**
 * `Piotr: hej` is a name and a message. The model returns both as one person,
 * or the greeting as another one.
 */
const cutAtSpeaker = (span: Span, speakers: Span[]): Span[] => {
  const speaker = speakers.find(
    (candidate) => span.start <= candidate.end + 2 && span.end > candidate.start,
  );
  if (!speaker) return [span];
  const start = Math.max(span.start, speaker.end);
  const raw = span.text.slice(start - span.start);
  const text = raw.replace(/^[:\s]+/, "");
  if (!/\p{Lu}/u.test(text) && !isGivenName(text)) return [];
  return [{ ...span, start: span.end - text.length, text }];
};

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
  keyValues: KeyValue[];
}

// A trading name can be identical to an interface label. Let a model
// match survive in party fields, including unquoted multi-word values.
const PARTY = /^\p{L}[\p{L}\p{M}’'-]*(?: +\p{L}[\p{L}\p{M}’'-]*){1,5}$/u;
export const partyFields = (fields: KeyValue[], input: string) => {
  const ranges = [];
  for (const { key, value, valueStart, quoted } of fields) {
    if (!TRADING_PARTY.test(key) && !/^(?:client|customer)$/i.test(key)) continue;
    if (value.length > 120) continue;
    let text = value;
    if (!quoted) {
      const rest = input.slice(valueStart, valueStart + 121);
      text = rest.split(/[;|,\r\n\t)}\]]/, 1)[0]!.trimEnd();
    }
    if (!PARTY.test(text) || text.length > 120) continue;
    ranges.push({ start: valueStart, end: valueStart + text.length });
  }
  return sortMerged(ranges);
};

const adjacentName = (input: string, range: Range, text: string) => {
  if (!/^[\p{Script=Latin}\p{M}]{2,48}$/u.test(text)) return false;
  const before = /(?<![\p{L}\p{M}\d_])[\p{Script=Latin}\p{M}]{2,40}[ \t]{1,6}$/u.exec(
    input.slice(Math.max(0, range.start - 48), range.start),
  )?.[0];
  if (before && isKnownPerson(before + text)) return true;
  const after = /^[ \t]{1,6}[\p{Script=Latin}\p{M}]{2,40}(?![\p{L}\p{M}\d_])/u.exec(
    input.slice(range.end, range.end + 48),
  )?.[0];
  return !!after && (isKnownPerson(text + after) || hasLegalForm(text + after));
};

// Token classifiers can return a suffix of a word. GLiNER can also split
// inside a name at a decomposed accent. Only extend through Latin letters
// and marks when the complete text has independent evidence of a name.
const completeWord = (span: Span, input: string): Span => {
  if (span.type !== "person" && span.type !== "org") return span;
  if (!/[\p{Script=Latin}\p{M}]/u.test((input[span.start - 1] ?? "") + (input[span.end] ?? "")))
    return span;
  const left = input.slice(Math.max(0, span.start - 64), span.start);
  const right = input.slice(span.end, span.end + 64);
  const prefix = /[\p{Script=Latin}\p{M}]+$/u.exec(left)?.[0] ?? "";
  const suffix = /^[\p{Script=Latin}\p{M}]+/u.exec(right)?.[0] ?? "";
  const start = span.start - (/^[\p{Script=Latin}\p{M}]/u.test(span.text) ? prefix.length : 0);
  const end = span.end + (/[\p{Script=Latin}\p{M}]$/u.test(span.text) ? suffix.length : 0);
  if (start === span.start && end === span.end) return span;
  if (
    /[\p{L}\p{M}\d_\\@]/u.test(input[start - 1] ?? "") ||
    /[\p{L}\p{M}\d_@]/u.test(input[end] ?? "")
  )
    return span;
  const text = input.slice(start, end);
  if (!isKnownPerson(text) && !hasLegalForm(text) && !adjacentName(input, { start, end }, text))
    return span;
  return { ...span, start, end, text };
};

const completeNames = (input: string, spans: Span[], syntax: Range[], structural: Span[]) => {
  let taken: Range[] | undefined;
  return spans.map((span) => {
    const word = completeWord(span, input);
    if (word === span) return span;
    // Do not steal characters from a neighboring prediction. A partial
    // overlap can change which span survives conflict resolution.
    taken ??= sortMerged([...spans, ...syntax, ...structural]);
    if (word.start < span.start && intersects(taken, { start: word.start, end: span.start }))
      return span;
    if (word.end > span.end && intersects(taken, { start: span.end, end: word.end })) return span;
    return word;
  });
};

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
  { input, recordSyntax, keyValues }: SemanticContext,
): Span[] => {
  if (semantic.length === 0) return [];
  const uncertainTypes = corroboratedTypes(detectors);
  const structuralRegions = sortMerged(structural);
  // Brackets delimit the speaker exactly. Treat them as syntax so a
  // lowercase name at the start of the message survives greeting cleanup.
  const speakers: Span[] = [];
  const labels: Range[] = [];
  for (const span of structural) {
    if (span.detector !== "speaker") continue;
    if (input[span.end] === ">" && input[span.start - 1] === "<")
      labels.push({ start: span.start - 1, end: span.end + 1 });
    else speakers.push(span);
  }
  const parties = partyFields(keyValues, input);
  const syntax = syntaxRanges(input, [...recordSyntax, ...labels], parties, keyValues);

  const accepted = alignEscapes(semantic, input)
    .flatMap((span) => splitCells(span, input))
    .flatMap((span) => cutAtSpeaker(span, speakers))
    .flatMap((span) => trimSyntax(span, syntax, input))
    .filter((span) => {
      if (FIXED_PHRASE.test(span.text) && !intersects(parties, span)) return false;
      if (isNoise(span, input) || isCodeName(span, input)) return false;
      if (isFieldName(span, input)) return false;
      if (uncertainTypes.has(span.type)) return intersects(structuralRegions, span);
      return true;
    });
  return completeNames(input, accepted, syntax, structural);
};

/** `Żaneta Grudzień`, `Krystian Żurawski, Koper s.c.` */
const BESIDE = /^,? $/;

// A typed party can corroborate an adjacent weak prediction without
// absorbing the slash into one larger replacement.
export const separateParties = (left: Span, right: Span, gap: string) =>
  (left.type === "org" || left.type === "person") &&
  left.type === right.type &&
  (left.source === "key-context" || right.source === "key-context") &&
  /^[ \t]+\/[ \t]+$/.test(gap);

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

  const beside = (left: Span, right: Span) => {
    const gap = input.slice(left.end, right.start);
    return BESIDE.test(gap) || separateParties(left, right, gap);
  };
  return spans.filter((span, index) => {
    if (!isWeak(span)) return true;
    if (span.type === "org" && hasLegalForm(span.text)) return true;
    const previous = spans[index - 1];
    const next = spans[index + 1];
    if (previous && !isWeak(previous) && beside(previous, span)) return true;
    return next !== undefined && !isWeak(next) && beside(span, next);
  });
};
