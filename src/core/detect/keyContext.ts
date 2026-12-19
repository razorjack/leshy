import { qualifiedRanges } from "./qualified.ts";
import { AFFILIATION_KEY, isExplicitCompany } from "./companies.ts";
import { isRoleLabel, isTradingLabel } from "./operational.ts";
import type { Detector, Span } from "../types.ts";
import { isTechnicalName } from "./codeNoise.ts";
import { plausibleFieldName, completePersonField, extendValue, unwrapValue } from "./fieldValue.ts";

export interface KeyValue {
  key: string;
  /** The whole label when the key is its last word: `Patient ID` for `ID`. */
  label?: string;
  value: string;
  valueStart: number;
  valueEnd: number;
  quoted: boolean;
}

// One pass over the raw text finds key-value pairs across all supported
// syntaxes without parsing any of them:
//   "key": "v"   "key":42        JSON
//   key: "v"     key: 42         Ruby inspect / YAML-ish
//   :key => "v"  "key" => "v"    Ruby hash
//   key: 'v'                     JS object literal
//   key=v        key="v"         logfmt
//   ?key=v&key=v                 query string / cookie
// An unquoted value ends at the first separator of any of those syntaxes; `?`,
// `&` and `;` are in the set so a query string yields one pair per parameter:
// `scheme://host/path` reads as the pair `scheme=//host/path`, and without `?`
// that value would swallow the first parameter.
// Backticks and asterisks around a key are Markdown, `["key"]=>` is PHP.
const KV =
  /(?<![\p{L}\d_])(?::?["'`*]{0,3})([\p{L}_][\p{L}\d_.[\]-]{0,120})["'`*]{0,3}\]?\s*(?:=>|:|=)(?:[*`]{1,3}(?=\s))?\s*(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|(\[|\{|[^\s,;&?}\]"']+))/giu;

const BARE_LITERAL = /^(?:null|nil|none|nan|true|false|undefined)$/i;
export const isBareLiteral = (value: string): boolean => BARE_LITERAL.test(value);

const LIST_MEMBER = /\s*(?:([[\]])|,|"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|([^\s,{}[\]"']+))/y;

export const field = (key: string, value: string, valueStart: number, quoted = true): KeyValue => ({
  key,
  value,
  valueStart,
  valueEnd: valueStart + value.length,
  quoted,
});

const listMembers = (input: string, start: number, key: string): KeyValue[] => {
  const members: KeyValue[] = [];
  LIST_MEMBER.lastIndex = start + 1;
  let depth = 1;
  while (depth > 0) {
    const match = LIST_MEMBER.exec(input);
    if (!match) break;
    if (match[1] === "[") depth++;
    if (match[1] === "]") depth--;
    const value = match[2] ?? match[3] ?? match[4];
    if (!value) continue;
    const quoted = match[4] === undefined;
    const offset = LIST_MEMBER.lastIndex - value.length - Number(quoted);
    members.push(field(key, value, offset, quoted));
  }
  return members;
};

const keyPath = (key: string): string =>
  key
    .replace(/\[([^\]]*)\]/g, ".$1")
    .replace(/[.\]]+$/, "")
    .replace(/['’]/g, "")
    .replace(/([a-z])([A-Z])/g, "$1_$2")
    .replace(/[- ]+/g, "_");

const mailboxFields = (pair: KeyValue): KeyValue[] | undefined => {
  if (!pair.quoted || !pair.value.includes("<")) return;
  if (
    !/(?:^|_)(?:name|full_name|display_name|email|from|to|sender|recipient|contact)$/i.test(
      keyPath(pair.key),
    )
  )
    return;
  const mailbox = pair.value.match(/^([^\s<>](?:[^<>]*[^\s<>])?)\s*<([^\s<>@]+@[^\s<>@]+)>\s*$/d);
  if (!mailbox) return;
  return [
    field("full_name", mailbox[1]!, pair.valueStart + mailbox.indices![1]![0]),
    field("email", mailbox[2]!, pair.valueStart + mailbox.indices![2]![0]),
  ];
};

const expandValue = (input: string, pair: KeyValue): KeyValue[] => {
  const mailbox = mailboxFields(pair);
  if (mailbox) return mailbox;
  const { key, value, valueStart, quoted } = pair;
  if (!quoted && /^\$\d+$/.test(value)) return [];
  if (!quoted && value === "{") return [];
  if (!quoted && value === "[") return listMembers(input, valueStart, key);
  if (
    quoted &&
    /(?:ssn|social_security|pesel|iban|email|card_number|phone)/i.test(key) &&
    /[,;]/.test(value)
  ) {
    return Array.from(value.matchAll(/[^\s,;](?:[^,;]*[^\s,;])?/g), (part) =>
      field(key, part[0], valueStart + part.index),
    );
  }
  return [pair];
};

// The last word of a label is often generic ("Phone number", "Nr konta"), so
// the words before it decide what the value is.
const GENERIC_WORD =
  /^(?:number|numer|no|nr|num|id|code|name|holder|address|date|birth|key|licen[cs]e|plate|security|phone|digits|konta|telefonu|dowodu|paszportu|urodzenia|ur\.?|pocztowy|nummer)$/i;
const LABEL_WORDS = /(?:[\p{L}][\p{L}'’.]*[ \t]+){1,3}$/u;
const LABEL_REACH = 60;

const fullLabel = (input: string, keyStart: number, key: string): string | undefined => {
  if (!GENERIC_WORD.test(key)) return undefined;
  const before = input.slice(Math.max(0, keyStart - LABEL_REACH), keyStart);
  const words = before.match(LABEL_WORDS)?.[0];
  return words === undefined ? undefined : keyPath(words + key);
};

const LOG_LABEL = /^(?:trace|debug|info|warn|error|message|statement|query|sql)$/i;
const ARGUMENT_LABEL = /^(?:args|arguments|params|parameters)$/i;
const NESTED_KEY = /^[\p{L}_][\p{L}\d_.-]{0,120}(?:=(?!=)|:(?!:))/u;

// A heading can consume the first field of a diagnostic block. Require
// a known child key so a name before a colon can still identify a speaker.
const SECTION =
  /^(?:account|address|author|client|company|contact|customer|employee|location|organization|owner|patient|recipient|reviewer|sender|user)$/i;
const CHILD =
  /^(?:full_name|display_name|first_name|last_name|name|user(?:name)?|login|author|owner|assignee|reviewer|company|organization|email|address|phone|tel|password|session(?:_id)?|token|dob|birth_date|seq|count|attempt|retry|retries|offset|limit|version|size|status|state|mode|branch|enabled|active|valid|environment|level)$/i;
const METADATA =
  /^(?:(?:seq|count|attempt|retry|retries|offset|limit|version|size)=\d{1,8}|[a-z_]+=(?:true|false|null)|(?:status|state)=(?:ready|pending|active|inactive|ok|failed|online|offline)|mode=(?:sync|async)|branch=(?:main|master|develop|trunk))$/i;
const NEXT_FIELD = /(["']?)([\w.-]{1,120})\1[ \t]*(?::(?=[ \t\r\n"'[{])|=(?!=))/y;
const ASSIGNMENT = new RegExp(KV, "iuy");

const fieldAfterHeading = (input: string, match: RegExpExecArray, end: number) => {
  const value = match[4] ?? match[3] ?? match[2]!;
  const offset = end - value.length - (match[4] === undefined ? 2 : 0);
  const prefix = input.slice(match.index, offset);
  const inline = match[4] !== undefined && /:[ \t]+$/.test(prefix) && value.includes("=");
  const multiline = /(?:=>|[:=])\s*[\r\n][ \t]*$/.test(prefix);
  if (!inline && !multiline) return;
  NEXT_FIELD.lastIndex = offset;
  const child = NEXT_FIELD.exec(input);
  const known = child && CHILD.test(child[2]!);
  if (multiline && (!known || !/:\s*[\r\n][ \t]*$/.test(prefix))) {
    // A continuation can also be the next assignment. Keep the parent
    // value and scan again at this exact offset using the full key syntax.
    ASSIGNMENT.lastIndex = offset;
    if (ASSIGNMENT.test(input)) return { offset, container: false };
    return;
  }
  if (!known) return;
  if (inline) return { offset, container: ARGUMENT_LABEL.test(match[1]!) };
  // A password can itself look like an assignment. Keep the outer
  // match unless it covers just a field label or technical metadata.
  const syntax = NEXT_FIELD.lastIndex >= end || METADATA.test(value);
  return { offset, container: syntax && SECTION.test(match[1]!) };
};

// A namespace or an argument label can consume the first argument of
// the call. Resume scanning before the argument's own key.
const keyMatches = function* (input: string) {
  const headings = /(?:=>|[:=])[ \t]*[\r\n]|:[ \t]+[\w.-]{1,120}=/.test(input);
  if (
    !headings &&
    !input.includes("::") &&
    !/\b(?:args|arguments|params|parameters)\b/i.test(input)
  ) {
    yield* input.matchAll(KV);
    return;
  }
  const ends = new Map(qualifiedRanges(input).map(({ start, end }) => [start, end]));
  const pattern = new RegExp(KV);
  let match;
  while ((match = pattern.exec(input))) {
    const nested = headings ? fieldAfterHeading(input, match, pattern.lastIndex) : undefined;
    if (nested !== undefined) {
      if (!nested.container) yield match;
      pattern.lastIndex = nested.offset;
      continue;
    }
    const key = match[1]!;
    const start = match.index + match[0].indexOf(key);
    const value = match[4];
    if (value && ARGUMENT_LABEL.test(key) && NESTED_KEY.test(value)) {
      pattern.lastIndex -= value.length;
      continue;
    }
    const symbol =
      value && LOG_LABEL.test(key) && !value.startsWith(":")
        ? pattern.lastIndex - value.length
        : start;
    const end = ends.get(symbol);
    if (end === undefined) yield match;
    else pattern.lastIndex = end;
  }
};

// Do not introduce preserve evidence from a second reading of the same
// sensitive token (password followed by id=alice on the next line).
// A child extending beyond the token can still cover new text.
const coveredContinuation = (
  input: string,
  parent: KeyValue,
  child: KeyValue,
  detectors: Detector[],
) => {
  if (parent.quoted || parent.valueStart >= child.valueStart || parent.valueEnd < child.valueEnd)
    return false;
  const outer = fieldSpan(input, detectors, parent);
  if (!outer || outer.start > parent.valueStart || outer.end < parent.valueEnd) return false;
  const inner = fieldSpan(input, detectors, child);
  return !inner || inner.end <= outer.end;
};

export const scanKeyValues = (
  input: string,
  syntaxStarts?: ReadonlySet<number>,
  detectors?: Detector[],
): KeyValue[] => {
  const keyValues: KeyValue[] = [];
  for (const match of keyMatches(input)) {
    const key = match[1]!;
    const value = match[2] ?? match[3] ?? match[4];
    if (!value) continue;
    const quoted = match[4] === undefined;
    const valueStart = match.index + match[0].length - value.length - Number(quoted);
    if (!quoted && syntaxStarts?.has(valueStart)) continue;
    const label = fullLabel(input, match.index + match[0].indexOf(key), key);
    for (const member of expandValue(input, field(key, value, valueStart, quoted))) {
      const unwrapped = unwrapValue(input, member);
      if (!unwrapped) continue;
      const pair = label === undefined ? unwrapped : { ...unwrapped, label };
      const previous = keyValues.at(-1);
      if (
        detectors &&
        previous?.valueStart === match.index &&
        coveredContinuation(input, previous, pair, detectors)
      )
        continue;
      keyValues.push(pair);
    }
  }
  return keyValues;
};

// `phone_type` and `password_changed_at` describe a value, they do not hold it.
// A blood type and a marital status are values of their own.
const DESCRIPTOR =
  /(?<!blood|marital|civil|hiv)_(?:type|kind|status|verified|confirmed|count|size|length|format|enabled|disabled|required|valid|present|label|placeholder|pattern|regex|field|column|index|policy|provider|version|limit|at)$/i;

/** Names a key may go by, from the most to the least specific. */
const keyNames = (keyValue: KeyValue): Set<string> => {
  const names = new Set<string>();
  const words = keyValue.label?.split("_") ?? [];
  for (let start = 0; start < words.length - 1; start++) names.add(words.slice(start).join("_"));
  const canonical = keyPath(keyValue.key);
  names.add(keyValue.key);
  names.add(canonical);
  names.add(canonical.split(".").at(-1)!);
  return names;
};

/**
 * The first enabled detector that claims this key and accepts its value.
 * `checkValue` is off for a lone field name, such as a column header.
 */
export const detectorForField = (
  keyValue: KeyValue,
  detectors: Detector[],
  checkValue = true,
): Detector | undefined => {
  for (const name of keyNames(keyValue)) {
    if (DESCRIPTOR.test(keyPath(name))) continue;
    const detector = detectors.find(
      (detector) =>
        detector.enabled &&
        detector.keys?.test(name) &&
        (!checkValue || (detector.accepts?.(keyValue.value, name) ?? true)),
    );
    if (detector) return detector;
  }
  return undefined;
};

/** `Job User: retry 3` is a status, not a login. */
const isRetryCount = (input: string, { quoted, value, valueEnd }: KeyValue): boolean =>
  !quoted &&
  /^(?:retry|attempt|backoff)$/i.test(value) &&
  /^ #?\d/.test(input.slice(valueEnd, valueEnd + 3));

// Only infer a missing key from a complete, delimited value. A free-text
// message or an unquoted token can end in a legal form by coincidence.
const inferredCompany = (pair: KeyValue, detectors: Detector[]) => {
  if (!pair.quoted || !(isExplicitCompany(pair.value) || isTradingLabel(pair.key, pair.value)))
    return;
  return detectorForField(field("company", pair.value, pair.valueStart), detectors);
};

// A spaced alias can end in a word which is not a key on its own.
// Only use the label if an active detector recognizes the full name.
const spacedPersonField = (input: string, pair: KeyValue, detectors: Detector[]) => {
  if (pair.label || !/^\p{L}+$/u.test(pair.key)) return;
  const prefix = input.slice(Math.max(0, pair.valueStart - LABEL_REACH), pair.valueStart);
  const label = prefix.match(
    /(?<![\p{L}\p{N}_.-])(\p{L}+(?:[ \t]+\p{L}+){1,2})["']?[ \t]*(?:=>|:|=)[ \t]*["']?$/u,
  )?.[1];
  if (!label || label.split(/[ \t]+/).at(-1) !== pair.key) return;
  const full = completePersonField(input, { ...pair, key: "full_name" });
  if (!plausibleFieldName(full.value, true)) return;
  const candidate = { ...full, key: pair.key, label: keyPath(label.replaceAll("\t", " ")) };
  const detector = detectorForField(candidate, detectors);
  if (detector?.id === "person") return { candidate, detector };
};

// Only skip an empty person field when the following line is known
// metadata. A name and a colon may introduce a speaker.
const isMetadataLine = (input: string, pair: KeyValue) => {
  if (pair.quoted || !/^[a-z_]+:$/.test(pair.value)) return false;
  const key = pair.value.slice(0, -1);
  if (!CHILD.test(key)) return false;
  const prefix = input.slice(Math.max(0, pair.valueStart - LABEL_REACH), pair.valueStart);
  if (!/:[ \t]*\r?\n[ \t]*$/.test(prefix)) return false;
  const value = input
    .slice(pair.valueEnd, pair.valueEnd + LABEL_REACH)
    .match(/^[ \t]+(\S+)[ \t]*(?:\r?\n|$)/)?.[1];
  return !!value && METADATA.test(key + "=" + value);
};

const acceptedField = (input: string, scanned: KeyValue, detectors: Detector[]) => {
  const candidate = AFFILIATION_KEY.test(scanned.key)
    ? extendValue(input, scanned, "org")
    : completePersonField(input, scanned);
  const complete = candidate !== scanned ? detectorForField(candidate, detectors) : undefined;
  const detector =
    complete?.type === "person" || complete?.type === "org"
      ? complete
      : (detectorForField(scanned, detectors) ?? inferredCompany(scanned, detectors));
  if (!detector) return spacedPersonField(input, scanned, detectors);
  if (detector.id === "person" && isMetadataLine(input, scanned)) return;
  // A login detector can otherwise claim just "build" in "build agent".
  if (detector.id === "username" && isRoleLabel(candidate.key, candidate.value)) return;
  return { detector, candidate: detector === complete ? candidate : scanned };
};

const fieldSpan = (input: string, detectors: Detector[], scanned: KeyValue): Span | undefined => {
  if (!scanned.quoted && BARE_LITERAL.test(scanned.value)) return;
  const match = acceptedField(input, scanned, detectors);
  if (!match) return;
  const { detector, candidate } = match;
  const keyValue = extendValue(input, candidate, detector.type);
  const range = { start: keyValue.valueStart, end: keyValue.valueEnd };
  if (isTechnicalName(keyValue.label ?? keyValue.key, keyValue.value, input, range)) return;
  if (detector.id === "username" && isRetryCount(input, keyValue)) return;
  return {
    start: keyValue.valueStart,
    end: keyValue.valueEnd,
    text: keyValue.value,
    type: detector.type,
    detector: detector.id,
    source: "key-context",
    score: 1,
  };
};

/** Values under PII-suggesting keys become key-context spans of that detector. */
export const detectByKey = (
  input: string,
  detectors: Detector[],
  keyValues: KeyValue[] = scanKeyValues(input, undefined, detectors),
): Span[] => {
  const spans: Span[] = [];

  for (const scanned of keyValues) {
    const span = fieldSpan(input, detectors, scanned);
    if (span) spans.push(span);
  }
  return spans;
};
