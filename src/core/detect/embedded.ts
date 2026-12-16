import type { Detector, Span } from "../types.ts";
import { detectByKey, scanKeyValues, type KeyValue } from "./keyContext.ts";
import { detectStructural } from "./structural.ts";

const ESCAPE =
  /(?:%[c-f][\da-f](?:%[89ab][\da-f]){1,3}|%[\da-f]{2})|\\u[\da-f]{4}|\\["\\]|&#(?:x[\da-f]+|\d+);|&commat;/gi;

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
  if (token.toLowerCase() === "&commat;") return "@";
  const hex = token[2]?.toLowerCase() === "x";
  const code = parseInt(token.slice(hex ? 3 : 2, -1), hex ? 16 : 10);
  return code <= 0x10ffff ? String.fromCodePoint(code) : token;
};

// Offsets are UTF-16 boundaries, including when a decoded code point takes
// two code units. A second pass handles escapes inside a JSON-encoded string.
const decode = (source: string) => {
  let text = source;
  let offsets: number[] | undefined;
  for (let depth = 0; depth < 2; depth++) {
    const mapped: number[] = [];
    let cursor = 0;
    let decoded = "";
    for (const match of text.matchAll(ESCAPE)) {
      const token = match[0];
      const replacement = decodeEscape(token);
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

const nestedFields = (pairs: KeyValue[]): KeyValue[] => {
  const nested: KeyValue[] = [];
  for (const pair of pairs) {
    if (!pair.quoted || !/[:=]/.test(pair.value)) continue;
    for (const inner of scanKeyValues(pair.value)) {
      nested.push({
        ...inner,
        valueStart: pair.valueStart + inner.valueStart,
        valueEnd: pair.valueStart + inner.valueEnd,
      });
    }
  }
  return nested;
};

export const detectEmbedded = (input: string, detectors: Detector[], pairs: KeyValue[]): Span[] => {
  const { text, offsets } = decode(input);
  if (!offsets) return detectByKey(input, detectors, nestedFields(pairs));

  const fields = scanKeyValues(text);
  const keyed = detectByKey(text, detectors, [...fields, ...nestedFields(fields)]);
  const hits = [...detectStructural(text, detectors), ...keyed];
  const spans: Span[] = [];
  for (const hit of hits) {
    const start = offsets[hit.start]!;
    const end = offsets[hit.end]!;
    // An encoded key may identify a plain value, as in user%5Bdob%5D.
    if (hit.source === "structural" && end - start === hit.text.length) continue;
    spans.push({ ...hit, start, end, text: input.slice(start, end) });
  }
  return spans;
};

export const decodedValue = (source: string): string => decode(source).text;

export const encodeFake = (source: string, fake: string): string => {
  if (/%[\da-f]{2}/i.test(source) && !/@/.test(source)) return encodeURIComponent(fake);
  if (!fake.includes("@")) return fake;
  const separator = source.match(/\\+u0040|&#(?:64|x40);|&commat;/i);
  if (!separator) return fake;
  return fake.replace("@", separator[0]);
};
