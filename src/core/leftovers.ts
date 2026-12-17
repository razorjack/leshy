import type { Leftover, LeftoverReason, Span } from "./types.ts";
import { DATE } from "./detect/detectors/labelled.ts";
import { intersects, sortMerged, type Range } from "./detect/ranges.ts";

/**
 * Text that no rule claimed but that looks like it could be personal or secret.
 * Detection stays precise by not guessing at these; a person decides instead.
 */

const LONG_NUMBER = /(?<![\w.:/-])\+?\d(?:[ -]?\d){8,18}(?![\w.:/-])/g;
const TOKEN = /(?<![\w+/.-])[A-Za-z0-9_+/-]{20,200}={0,2}(?![\w+/=-])/g;
const ADDRESS_SIGN =
  /[\p{L}\d._%+-]{2,64}(?:@| ?[[(]at[\])] ?)[\p{L}\d-]{2,63}(?:\.| ?[[(]dot[\])] ?)\p{L}{2,20}/giu;
const BIRTH_WORD =
  /born|birth|\bdob\b|b-day|urodz|\bur\.|gebor|\bgeb\.|nacid|naiss|\bn[ée]e?\b|nascid/iu;
const BIRTH_REACH = 48;

const isEpoch = (digits: string): boolean => /^1[4-9]\d{8}(?:\d{3}|\d{6})?$/.test(digits);
const isCompactTime = (digits: string): boolean =>
  /^20\d\d(?:0[1-9]|1[0-2])(?:[0-2]\d|3[01])(?:\d{2}|\d{4}|\d{6}|\d{9})?$/.test(digits);

const isPlainNumber = (text: string): boolean => {
  const digits = text.replace(/\D/g, "");
  return isEpoch(digits) || isCompactTime(digits) || /^(\d)\1+$/.test(digits);
};

const bitsPerCharacter = (text: string): number => {
  const counts = new Map<string, number>();
  for (const character of text) counts.set(character, (counts.get(character) ?? 0) + 1);
  let bits = 0;
  for (const count of counts.values())
    bits -= (count / text.length) * Math.log2(count / text.length);
  return bits;
};

// Base64 of PNG, JPEG, GIF, WebP and WOFF files.
const EMBEDDED_FILE = /^(?:iVBORw0KGgo|\/9j\/|R0lGOD|UklGR|d09G)/;

/** Mixed case and digits with no repetition: keys look like this, names do not. */
const isRandom = (text: string): boolean =>
  !EMBEDDED_FILE.test(text) &&
  /[a-z]/.test(text) &&
  /[A-Z]/.test(text) &&
  (text.match(/\d/g)?.length ?? 0) >= 2 &&
  !/^[A-Za-z]+(?:[-_/][A-Za-z]+)*[-_/]?\d*$/.test(text) &&
  bitsPerCharacter(text) >= 3.8;

const ID_KEY =
  /(?:^|[^\p{L}\d])[\w.-]*_?(?:id|uuid|guid|sha|hash|digest|etag|integrity|checksum|version|revision)["']?\s*(?::|=>|=)\s*["']?$/iu;

/** The reader already knows what a value under `order_id` or `integrity` is. */
const isNamedId = (input: string, start: number): boolean =>
  ID_KEY.test(input.slice(Math.max(0, start - 48), start)) ||
  /sha(?:1|256|384|512)[-:]$/.test(input.slice(Math.max(0, start - 8), start));

interface Candidate extends Range {
  text: string;
  reason: LeftoverReason;
}

const candidates = (
  input: string,
  pattern: RegExp,
  reason: LeftoverReason,
  accepts: (text: string, start: number) => boolean,
): Candidate[] =>
  Array.from(input.matchAll(pattern), (match) => ({
    start: match.index,
    end: match.index + match[0].length,
    text: match[0],
    reason,
  })).filter((candidate) => accepts(candidate.text, candidate.start));

const isNearBirthWord = (input: string, text: string, start: number): boolean =>
  BIRTH_WORD.test(input.slice(Math.max(0, start - BIRTH_REACH), start + text.length + BIRTH_REACH));

const MAX_LEFTOVERS = 50;

/** Distinct suspicious values outside the replaced spans, in reading order. */
export const findLeftovers = (input: string, spans: Span[], keep: string[]): Leftover[] => {
  const replaced = sortMerged(spans);
  const kept = new Set(keep);
  const found = [
    ...candidates(
      input,
      LONG_NUMBER,
      "number",
      (text, start) => !isPlainNumber(text) && !isNamedId(input, start),
    ),
    ...candidates(
      input,
      TOKEN,
      "token",
      (text, start) => isRandom(text) && !isNamedId(input, start),
    ),
    ...candidates(input, ADDRESS_SIGN, "email", (text) => !/\.example$/i.test(text)),
    ...candidates(input, new RegExp(DATE, "gu"), "birth-date", (text, start) =>
      isNearBirthWord(input, text, start),
    ),
  ];

  const leftovers = new Map<string, Leftover>();
  for (const candidate of found.sort((left, right) => left.start - right.start)) {
    if (kept.has(candidate.text) || intersects(replaced, candidate)) continue;
    const known = leftovers.get(candidate.text);
    if (known) known.count++;
    else if (leftovers.size < MAX_LEFTOVERS)
      leftovers.set(candidate.text, { text: candidate.text, reason: candidate.reason, count: 1 });
  }
  return [...leftovers.values()];
};
