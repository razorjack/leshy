import type { Range } from "./ranges.ts";
import { enumRanges } from "./codeNoise.ts";
import { captionRanges } from "./operational.ts";
import type { Detector, Span } from "../types.ts";
import {
  detectorForField,
  detectByKey,
  scanKeyValues,
  field,
  type KeyValue,
} from "./keyContext.ts";
import { scanRecords } from "./records/index.ts";
import { detectStructural } from "./structural.ts";

const ESCAPE =
  /(?:%[c-f][\da-f](?:%[89ab][\da-f]){1,3}|%[\da-f]{2})|\\u[\da-f]{4}|\\["\\/]|&#(?:x[\da-f]+|\d+);|&[a-z]{2,8};/gi;

const ENTITIES = new Map([
  ["amp", "&"],
  ["lt", "<"],
  ["gt", ">"],
  ["quot", '"'],
  ["apos", "'"],
  ["nbsp", "\u00a0"],
  ["commat", "@"],
  ["szlig", "ß"],
  ["oslash", "ø"],
  ["lstrok", "ł"],
]);

// Accented letters are named after the base letter and the mark: `&oacute;`.
const MARKS = new Map([
  ["acute", "\u0301"],
  ["grave", "\u0300"],
  ["circ", "\u0302"],
  ["tilde", "\u0303"],
  ["uml", "\u0308"],
  ["ring", "\u030a"],
  ["cedil", "\u0327"],
  ["caron", "\u030c"],
  ["ogon", "\u0328"],
  ["dot", "\u0307"],
]);

const decodeEntity = (name: string): string | undefined => {
  const symbol = ENTITIES.get(name.toLowerCase());
  if (symbol !== undefined) {
    const isUpper = name[0] !== name[0]!.toLowerCase();
    return isUpper ? symbol.toUpperCase() : symbol;
  }
  const mark = MARKS.get(name.slice(1));
  return mark === undefined ? undefined : (name[0]! + mark).normalize("NFC");
};

const decodeEscape = (token: string): string => {
  if (token.startsWith("%")) {
    try {
      return decodeURIComponent(token);
    } catch {
      return token;
    }
  }
  if (token.startsWith("\\u")) return String.fromCharCode(parseInt(token.slice(2), 16));
  if (token.startsWith("\\")) return token.slice(1);
  if (!token.startsWith("&#")) return decodeEntity(token.slice(1, -1)) ?? token;
  const hex = token[2]?.toLowerCase() === "x";
  const code = parseInt(token.slice(hex ? 3 : 2, -1), hex ? 16 : 10);
  return code <= 0x10ffff ? String.fromCodePoint(code) : token;
};

// Offsets are UTF-16 boundaries, including when a decoded code point takes
// two code units. Further passes handle JSON encoded inside a JSON string.
const MAX_DEPTH = 3;
const STRING_ESCAPE = /\\(?:["\\/bfnrt]|u[\da-fA-F]{4})/g;
const JSON_CONTROLS = new Map([
  ["\\b", "\b"],
  ["\\f", "\f"],
  ["\\n", "\n"],
  ["\\r", "\r"],
  ["\\t", "\t"],
]);
const decode = (source: string, mode: "mixed" | "json" = "mixed") => {
  const pattern = mode === "json" ? STRING_ESCAPE : ESCAPE;
  const passes = mode === "json" ? 1 : MAX_DEPTH;
  let text = source;
  let offsets: number[] | undefined;
  for (let depth = 0; depth < passes; depth++) {
    const mapped: number[] = [];
    let cursor = 0;
    let decoded = "";
    for (const match of text.matchAll(pattern)) {
      const token = match[0];
      const replacement = JSON_CONTROLS.get(token) ?? decodeEscape(token);
      if (replacement === token) continue;
      decoded += text.slice(cursor, match.index) + replacement;
      while (cursor < match.index) {
        mapped.push(offsets?.[cursor] ?? cursor);
        cursor++;
      }
      for (let index = 0; index < replacement.length; index++)
        mapped.push(offsets?.[cursor] ?? cursor);
      cursor += token.length;
    }
    if (!cursor) break;
    decoded += text.slice(cursor);
    for (; cursor <= text.length; cursor++) mapped.push(offsets?.[cursor] ?? cursor);
    text = decoded;
    offsets = mapped;
  }
  return { text, offsets };
};

const nestedFields = (pairs: KeyValue[], detectors: Detector[]): KeyValue[] => {
  const nested: KeyValue[] = [];
  for (const pair of pairs) {
    if (!pair.quoted || !/[:=]/.test(pair.value)) continue;
    for (const inner of scanKeyValues(pair.value, undefined, detectors)) {
      nested.push({
        ...inner,
        valueStart: pair.valueStart + inner.valueStart,
        valueEnd: pair.valueStart + inner.valueEnd,
      });
    }
  }
  return nested;
};

const restorePayload = (pair: KeyValue, offsets: number[], hits: Span[]) =>
  hits.map((hit) => {
    const start = offsets[hit.start]!,
      end = offsets[hit.end]!;
    return {
      ...hit,
      start: pair.valueStart + start,
      end: pair.valueStart + end,
      text: pair.value.slice(start, end),
    };
  });

// Fully decoding a JSON string can turn a quote inside a company
// into the end of the field. Read one serialization layer at a time
// and keep the original permissive scan for partial logs.
const MAX_JSON_LAYERS = 6;
export type PayloadSyntax = Range & { control?: true };

const payloadFields = (
  pair: KeyValue,
  detectors: Detector[],
  depth: number,
  syntax: PayloadSyntax[],
): Span[] => {
  if (depth >= MAX_JSON_LAYERS || !/^\s*[[{]/.test(pair.value)) return [];
  const { text, offsets } = decode(pair.value, "json");
  if (!offsets) return [];
  try {
    JSON.parse(text);
  } catch {
    return [];
  }
  const innerSyntax: PayloadSyntax[] = [];
  for (const match of text.matchAll(STRING_ESCAPE)) {
    if (JSON_CONTROLS.has(match[0]))
      innerSyntax.push({ start: match.index, end: match.index + match[0].length, control: true });
  }
  for (const match of text.matchAll(/(?<!\\)"([a-z][a-z0-9_]{0,62})"\s*:/g)) {
    const key = match[1]!;
    if (!detectorForField(field(key, "", 0), detectors, false)) continue;
    innerSyntax.push({ start: match.index + 1, end: match.index + 1 + key.length });
  }
  const fields = scanKeyValues(text, undefined, detectors);
  const hits = detectByKey(text, detectors, fields);
  for (const field of fields) {
    if (field.quoted && field.value.includes('\\"'))
      hits.push(...payloadFields(field, detectors, depth + 1, innerSyntax));
  }
  for (const range of innerSyntax)
    syntax.push({
      ...range,
      start: pair.valueStart + offsets[range.start]!,
      end: pair.valueStart + offsets[range.end]!,
    });
  return restorePayload(pair, offsets, hits);
};

const quotedPayloads = (pairs: KeyValue[], detectors: Detector[], syntax: PayloadSyntax[]) => {
  const spans: Span[] = [];
  for (const pair of pairs) {
    if (!pair.quoted || !pair.value.includes('\\"') || !/[:=]/.test(pair.value)) continue;
    const { text, offsets } = decode(pair.value);
    if (!offsets) continue;
    const hits = detectByKey(text, detectors, scanKeyValues(text, undefined, detectors));
    spans.push(...restorePayload(pair, offsets, hits));
    spans.push(...payloadFields(pair, detectors, 0, syntax));
  }
  return spans;
};

// Form separators belong to the wire format. Decode a value only after
// finding its end, so %26 inside a company cannot become a second field.
const PARAMETER =
  /(?:^|[?&\s"'])([\w.[\]-]{1,120})=((?:[\p{L}\p{M}\d_%+.,~’!*-]|'(?=[\p{L}%]))+)(?=[&#;\s"'\\]|$)/dgu;
const FORM_TYPES = new Set(["person", "org", "address", "street", "city"]);
const formFields = (input: string, detectors: Detector[]): Span[] => {
  if (!/[+%]/.test(input)) return [];
  const spans: Span[] = [];
  for (const match of input.matchAll(PARAMETER)) {
    const raw = match[2]!;
    if (!/[+%]/.test(raw)) continue;
    const value = decode(raw.replaceAll("+", " ")).text;
    const [start, end] = match.indices![2]!;
    const hits = detectByKey(value, detectors, [field(match[1]!, value, 0)]);
    for (const hit of hits) {
      if (!FORM_TYPES.has(hit.type)) continue;
      spans.push({ ...hit, start, end, text: raw });
    }
  }
  return spans;
};

export const usesFormSpaces = (input: string, span: Span) => {
  if (!FORM_TYPES.has(span.type) || !span.text.includes("+")) return false;
  const before = input.slice(Math.max(0, span.start - 126), span.start);
  if (!/(?:^|[?&\s"'])[\w.[\]-]{1,120}=$/.test(before)) return false;
  return /[?&][\w.[\]-]+=$/.test(before) || input[span.end] === "&" || span.type === "person";
};

// Model tokens can start inside a percent triplet or a nested Unicode
// escape. Map only boundaries the model used. Include the whole decoded
// letter, but leave a neighboring quote or separator outside the span.
const alignEncoded = (input: string, semantic: Span[], text: string, offsets: number[]): Span[] => {
  if (!semantic.length) return semantic;
  const boundaries = new Set(semantic.flatMap((span) => [span.start, span.end]));
  const starts = new Map<number, number>();
  const ends = new Map<number, number>();
  let index = 0;
  for (const char of text) {
    const left = offsets[index]!;
    index += char.length;
    const right = offsets[index]!;
    if (right - left <= char.length) continue;
    const include = /[\p{L}\p{M}\p{N}]/u.test(char);
    for (let i = left + 1; i < right; i++) {
      if (!boundaries.has(i)) continue;
      starts.set(i, include ? left : right);
      ends.set(i, include ? right : left);
    }
  }
  return semantic.flatMap((span) => {
    const start = starts.get(span.start) ?? span.start;
    const end = ends.get(span.end) ?? span.end;
    if (start >= end) return [];
    if (start === span.start && end === span.end) return [span];
    return [{ ...span, start, end, text: input.slice(start, end) }];
  });
};

// Model tokens can start inside a quoted field name. Unknown dictionary
// keys can themselves contain an identity, so only trim schema words.
const SCHEMA_KEY =
  /"(?:actor|assignee|author|reviewer|owner|approver|reporter|sender|recipient|name|full_name|username|company|email|address|phone|item|status|id|kind|level|event|error|message|label|caption|title|value|text|action)"[ \t]*:[ \t]*"?/gi;
const encodedSyntax = (text: string) => [
  ...captionRanges(text),
  ...enumRanges(text),
  ...Array.from(text.matchAll(SCHEMA_KEY), (match) => ({
    start: match.index,
    end: match.index + match[0].length,
  })),
];

export const detectEmbedded = (
  input: string,
  detectors: Detector[],
  pairs: KeyValue[],
  semantic: Span[],
) => {
  const spans = formFields(input, detectors);
  const { text, offsets } = decode(input);
  if (!offsets)
    return {
      spans: [...spans, ...detectByKey(input, detectors, nestedFields(pairs, detectors))],
      semantic,
      syntax: [],
      printedSyntax: [],
    };

  const printedSyntax: PayloadSyntax[] = [];
  spans.push(...quotedPayloads(pairs, detectors, printedSyntax));
  const records = scanRecords(text, detectors, "decoded");
  const fields = [...scanKeyValues(text, records.syntaxStarts, detectors), ...records.fields];
  const keyed = detectByKey(text, detectors, [...fields, ...nestedFields(fields, detectors)]);
  const hits = [...detectStructural(text, detectors), ...keyed];
  for (const hit of hits) {
    const start = offsets[hit.start]!;
    const end = offsets[hit.end]!;
    // An encoded key may identify a plain value, as in user%5Bdob%5D.
    if (hit.source === "structural" && end - start === hit.text.length) continue;
    spans.push({ ...hit, start, end, text: input.slice(start, end) });
  }
  const syntax = encodedSyntax(text).map(({ start, end }) => ({
    start: offsets[start]!,
    end: offsets[end]!,
  }));
  return { spans, semantic: alignEncoded(input, semantic, text, offsets), syntax, printedSyntax };
};

// Each string wrapper doubles the preceding backslashes and escapes
// the quote again. Only unwrap matching delimiters around a whole field.
export const compactValue = (input: string, span: Pick<Span, "text" | "start" | "end">) => {
  const source = span.text;
  if (!source.includes("\\") || input[span.start - 1] !== '"') return source;
  const max = 2 ** MAX_JSON_LAYERS;
  const prefix = input.slice(Math.max(0, span.start - max - 1), span.start - 1);
  const width = prefix.match(/\\+$/)?.[0].length ?? 0;
  if (!width || width >= max || !Number.isInteger(Math.log2(width + 1))) return source;
  const delimiter = input.slice(span.start - width - 1, span.start);
  if (!input.startsWith(delimiter, span.end)) return source;
  let value = source;
  for (let size = width; size > 0; size = (size - 1) / 2) {
    const inner = decode(value, "json").text;
    if (JSON.stringify(inner).slice(1, -1) !== value) return source;
    value = inner;
  }
  return value;
};

export const decodedValue = (source: string): string => decode(source).text;

export const encodeFake = (source: string, fake: string): string => {
  if (/%[\da-f]{2}/i.test(source) && !/@/.test(source)) return encodeURIComponent(fake);
  if (!fake.includes("@")) return fake;
  const separator = source.match(/\\+u0040|&#(?:64|x40);|&commat;/i);
  if (!separator) return fake;
  return fake.replace("@", separator[0]);
};
