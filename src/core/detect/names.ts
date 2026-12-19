import { isTimedHeading } from "./logLine.ts";
import { isGivenName } from "../generate/givenNames.ts";
import { tradingName } from "./companies.ts";
import { isEverydayWord } from "./everydayWords.ts";
import { isOperationalLabel } from "./operational.ts";
import type { Span } from "../types.ts";
import { normalise } from "../generate/derive.ts";

const FULL_NAME = /^\p{L}[\p{L}\p{M}'\u2019-]*(?:[ \t]+\p{L}[\p{L}\p{M}'\u2019-]*)+$/u;
const PART = /[\p{L}\p{M}\p{N}_]+(?:['\u2019-][\p{L}\p{M}\p{N}_]+)*/gu;
const CLOCK = /(?:^|\s)\[?\d\d?:\d\d(?::\d\d)?\]?[ \t]+$/;

/** Name-shaped text in a field that already identifies a person. */
export const isDisplayName = (text: string) =>
  /^\p{L}[\p{L}\p{M}’'.-]*(?:[ \t]+\p{L}[\p{L}\p{M}’'.-]*){1,4}$/u.test(text);

// Several common job and measurement terms are also given names.
const TECHNICAL_END =
  /\b(?:size|status|team|time|title|support|group|service|version|agent|manager|account|request|response|connection|error|failure|inquiries|department|desk|resources|hours|bot|office|help|center|sales|notifications)$/i;
export const isTechnicalLabel = (text: string) =>
  TECHNICAL_END.test(text) || isOperationalLabel(text);

const PERSONAL =
  /^\p{L}[\p{L}\p{M}'’-]+(?:[ \t]+(?:da|de|del|der|di|el|la|van|von|bin|al)){0,2}[ \t]+\p{L}[\p{L}\p{M}'’-]+$/iu;
export const isPersonalName = (text: string) => PERSONAL.test(text) && !isTechnicalLabel(text);

export const isKnownPerson = (text: string) => {
  if (!isPersonalName(text)) return false;
  const given = text.split(/[ \t]/)[0]!.normalize("NFC");
  return !isEverydayWord(given) && isGivenName(given);
};

const MAIL_ACTION =
  /^(?:email|e-mail|write|mail|message|send|contact|click|reach|open|help|support|request|reply|notify|read|view|more|kontakt|schreiben|napisz|wyślij)\b/iu;

export const isMailName = (text: string) =>
  isDisplayName(text) && !MAIL_ACTION.test(text) && !isTechnicalLabel(text);

const MAIL_INSTRUCTION =
  /\b(Contact|Kontakt|Notify|Email) ([\p{L}\p{M}’'. -]{3,110}?)[ \t]+<[^<>\s@]+@[^<>\s@]+>/dgu;

export const mailInstructions = (input: string) =>
  Array.from(input.matchAll(MAIL_INSTRUCTION)).flatMap((match) => {
    const text = match[2]!;
    if (!isMailName(text)) return [];
    const [start, end] = match.indices![2]!;
    return [{ action: match.index, start, end, text }];
  });

export const isSpeaker = (span: Span, input: string): boolean => {
  if (span.type !== "person" || !FULL_NAME.test(span.text)) return false;
  if (!/^:\s/.test(input.slice(span.end, span.end + 2))) return false;

  // Multi-word log labels also look like names. A chat timestamp supplies
  // context for predictions below the standalone speaker threshold.
  const prefix = input.slice(Math.max(0, span.start - 16), span.start);
  return span.score >= 0.85 || CLOCK.test(prefix);
};

interface NamePart {
  start: number;
  end: number;
  normalized: string;
}

const indexParts = (input: string) => {
  const parts: NamePart[] = [];
  const starts = new Map<string, number[]>();
  for (const match of input.matchAll(PART)) {
    const normalized = normalise(match[0], "person");
    const indices = starts.get(normalized) ?? [];
    indices.push(parts.length);
    starts.set(normalized, indices);
    parts.push({ start: match.index, end: match.index + match[0].length, normalized });
  }
  return { parts, starts };
};

const matchesName = (input: string, parts: NamePart[], index: number, name: string[]): boolean => {
  for (let offset = 1; offset < name.length; offset++) {
    const part = parts[index + offset];
    if (!part || part.normalized !== name[offset]) return false;
    const previous = parts[index + offset - 1]!;
    if (!/^[ \t]+$/.test(input.slice(previous.end, part.start))) return false;
  }
  return true;
};

// The identifier splitter can break an uppercase word at a decomposed
// accent. Match the complete trading name from an explicit company field
// without folding away accents or changing the input offsets.
const declaredCompany = (seed: Span) => {
  if (seed.type !== "org" || seed.source !== "key-context" || seed.text.length > 160) return;
  const name = tradingName(seed.text);
  if (name.replace(/[ \t]/g, "").length >= 6) return name;
};

// Even common words like "Max Power" can repeat a declared company
// in the speaker position. Keep the stricter rule for ordinary prose.
const companyVariant = (input: string, seed: Span, start: number, end: number) => {
  if (isTimedHeading(input, start, end)) return true;
  const text = input.slice(start, end);
  return (
    (/\p{M}/u.test(text) || /\p{M}/u.test(seed.text)) && !text.split(/[ \t]+/).every(isEverydayWord)
  );
};

// A single word like May or Will is too ambiguous for case-insensitive
// matching. Keep original offsets even when NFC changes the string length.
export const nameVariants = (input: string, seeds: Span[]): Span[] => {
  const names = new Map<string, Span>();
  for (const seed of seeds) {
    const value = seed.type === "person" ? seed.text : declaredCompany(seed);
    if (!value || !FULL_NAME.test(value)) continue;
    const key = normalise(value, "person");
    if (seed.type === "person" || !names.has(key)) names.set(key, seed);
  }
  if (!names.size) return [];
  const { parts, starts } = indexParts(input);
  const variants: Span[] = [];
  for (const [normalized, seed] of names) {
    const name = normalized.split(" ");
    for (const index of starts.get(name[0]!) ?? []) {
      if (!matchesName(input, parts, index, name)) continue;
      const start = parts[index]!.start;
      const end = parts[index + name.length - 1]!.end;
      const text = input.slice(start, end);
      if (seed.type === "org" && !companyVariant(input, seed, start, end)) continue;
      if (text !== seed.text) variants.push({ ...seed, start, end, text });
    }
  }
  return variants;
};
