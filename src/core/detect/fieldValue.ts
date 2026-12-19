import { isGivenName, isSurname } from "../generate/givenNames.ts";
import { isRoleLabel } from "./operational.ts";
import { isPersonalName, isMailName, isTechnicalLabel } from "./names.ts";
import type { EntityType } from "../types.ts";
import type { KeyValue } from "./keyContext.ts";

/**
 * Where a value really starts and ends. The scanner stops a bare value at the
 * first space or quote, which is right for logfmt but cuts `Decimal("42")` to
 * its type name and `name: Anna Nowak` to the first word.
 */

const LOOKAHEAD = 200;

const CALL = String.raw`(?:(?:new\s+)?[A-Za-z_][\w.:]*(?:<[\w<>, ]*>)?[([{]\s*)`;

// Each pattern captures the literal inside a printed wrapper. Order matters:
// a quoted argument wins over the bare forms.
const WRAPPERS = [
  /^(?:string|int|float)\(\d+\)\s*"([^"\n]*)"/d, // PHP var_dump
  new RegExp(String.raw`^${CALL}+[bru]?"([^"\n]*)"`, "d"),
  new RegExp(String.raw`^${CALL}+[bru]?'([^'\n]*)'`, "d"),
  /^[bru]{1,2}"([^"\n]*)"/di,
  /^[bru]{1,2}'([^'\n]*)'/di,
  /^[A-Za-z_][\w.:]*\((\d{4},\s*\d{1,2},\s*\d{1,2})/d, // datetime.date(1986, 8, 3)
  /^~[A-Z]\[([^\]\n]+)\]/d, // Elixir sigil
  /^#<(?:Date|DateTime|Time)[\w:]*:?\s*(\d{4}-\d{2}-\d{2})/d,
  /^[A-Za-z_][\w.:]*[([]([^()[\]"'\s,]+)[)\]]/d, // Decimal(42), Optional[42]
];

/** Moves an unquoted value inside its wrapper; undefined when none is closed. */
export const unwrapValue = (input: string, pair: KeyValue): KeyValue | undefined => {
  if (pair.quoted) return pair;
  const rest = input.slice(pair.valueStart, pair.valueStart + LOOKAHEAD);
  for (const wrapper of WRAPPERS) {
    const inner = rest.match(wrapper)?.indices?.[1];
    if (!inner) continue;
    const [start, end] = inner;
    return {
      ...pair,
      value: rest.slice(start, end),
      valueStart: pair.valueStart + start,
      valueEnd: pair.valueStart + end,
      quoted: true,
    };
  }
  // The wrapper's own name is not a value.
  if (/^[A-Za-z_][\w.:]*\($/.test(pair.value)) return undefined;
  return pair;
};

// A following word is part of the value only when it is not the next key.
const NEXT_WORD = String.raw`(?![\p{L}\p{M}\d_'’-]|\s*[:=])`;
const NAME_WORD = String.raw`\p{Lu}[\p{L}\p{M}'’.-]*`;
const NAME = new RegExp(String.raw`^${NAME_WORD}(?:[ \u00a0]${NAME_WORD}${NEXT_WORD}){0,3}`, "u");
// Personal fields in logfmt, query strings, YAML and HTTP headers can
// contain unquoted names. Require an end of field before testing a role.
const PERSON_FIELD =
  /(?:^|[_.-])(?:full[_-]?name|display[_-]?name|contact[_-]?name|assignee|reviewer|author|recipient|approver|actor|contact|patient|employee|attendee|passenger|beneficiary|signatory|physician|guest|assigned[_-]to)$/i;
const BARE_NAME =
  /^\p{L}[\p{L}\p{M}'’.-]{0,40}(?:[ \u00a0]+\p{L}[\p{L}\p{M}'’.-]{0,40}){1,3}(?=[ \t]*(?:$|[\r\n,;&|}\]]|<[^<>\s]+@)|[ \t]+[\w.-]+[ \t]*[:=])/u;

export const completePersonField = (input: string, pair: KeyValue): KeyValue => {
  if (pair.quoted || !PERSON_FIELD.test(pair.key)) return pair;
  const rest = input.slice(pair.valueStart, pair.valueStart + LOOKAHEAD);
  const name = rest.match(BARE_NAME)?.[0];
  if (!name || name.length <= pair.value.length) return pair;
  if (/ (?:pending|failed|skipped|approved|rejected|offline|online|active|inactive)$/.test(name))
    return pair;
  if (isTechnicalLabel(name) && !isRoleLabel(pair.key, name)) return pair;
  if (/^(?:contact|recipient)$/i.test(pair.key) && !isMailName(name)) return pair;
  if (/^(?:please|use|check|visit|see)\b/i.test(name)) return pair;
  return { ...pair, value: name, valueEnd: pair.valueStart + name.length };
};

const DATE_WORDS =
  /^(?:\d{1,2}\.?\s+\p{L}+\.?|\p{L}+\.?\s+\d{1,2}(?:st|nd|rd|th)?),?\s+\d{4}(?!\d)/u;

/** Multi-word shapes a bare value of this type may take. */
const SHAPES: Record<string, RegExp> = {
  city: NAME,
  dob: DATE_WORDS,
  phone: /^(?:\+|00)?\(?\d(?:[ ()./\u00a0-]{0,2}\d){6,14}(?!\d)/,
  ssn: /^\d{3}[ -]\d{2}[ -]\d{4}(?!\d)/,
  "credit-card": /^\d(?:[ -]?\d){11,18}(?!\d)/,
  iban: /^[A-Z]{2}\d{2}(?:[ \u00a0]?[A-Z\d]{4}){2,7}(?:[ \u00a0]?[A-Z\d]{1,4})?(?![A-Z\d])/i,
  account: /^\d(?:[ -]?\d){6,32}(?!\d)/,
  identifier: /^[A-Z\d]+(?:[ -](?:[A-Z]|[A-Z\d]*\d[A-Z\d]*)(?![\p{L}\d]|\s*[:=])){1,6}/u,
};

const LABELLED_LINE = /^[\s>*`#-]*[\p{L}\d_.'’*`() -]+:[*`\s]*$/u;
const WHOLE_LINE = /^[^"'{}=<>|\r\n]+/;
const DELIMITED = /^[^,;(){}[\]=:"'|\r\n]+(?=[,;)}\]])/;
const FREE_TEXT = new Set<EntityType>(["org", "address", "street"]);

const freeText = (input: string, start: number): string | undefined => {
  const lineStart = input.lastIndexOf("\n", start - 1) + 1;
  const rest = input.slice(start, start + LOOKAHEAD);
  if (LABELLED_LINE.test(input.slice(lineStart, start))) {
    const line = rest.match(WHOLE_LINE)?.[0];
    const endsLine = line !== undefined && /^(?:$|[\r\n])/.test(rest.slice(line.length));
    if (endsLine) return line.replace(/\s+#.*$/, "");
  }
  if (input[start - 1] === "=") return rest.match(DELIMITED)?.[0];
  return undefined;
};

// Either half of a dictionary match can also be routine text ("Alice
// disconnected", "on hold"). A new label needs evidence from both.
export const plausibleFieldName = (text: string, requireBothNames = false): boolean => {
  if (!isPersonalName(text)) return false;
  if (!requireBothNames && /^\p{Lu}.* \p{Lu}\S*$/u.test(text)) return true;
  const parts = text.split(/[ \t]+/);
  const first = parts[0]!.normalize("NFC");
  const last = parts.at(-1)!.normalize("NFC");
  if (/^\p{Lu}/u.test(first) && /^\p{Ll}/u.test(last)) return false;
  return isGivenName(first) && isSurname(last);
};

const personValue = (rest: string) => {
  const name = rest.match(BARE_NAME)?.[0];
  return name && plausibleFieldName(name) ? name : rest.match(NAME)?.[0];
};

/** Extends a bare value over the words that belong to it. */
export const extendValue = (input: string, pair: KeyValue, type: EntityType): KeyValue => {
  if (pair.quoted) return pair;
  const rest = input.slice(pair.valueStart, pair.valueStart + LOOKAHEAD);
  let extended: string | undefined;
  if (type === "person") extended = personValue(rest);
  else if (FREE_TEXT.has(type)) extended = freeText(input, pair.valueStart);
  else extended = rest.match(SHAPES[type] ?? /(?!)/)?.[0];
  const value = extended?.trimEnd();
  if (!value || value.length <= pair.value.length) return pair;
  return { ...pair, value, valueEnd: pair.valueStart + value.length };
};
