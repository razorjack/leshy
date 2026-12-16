import type { Detector, Span } from "../types.ts";

export interface KeyValue {
  key: string;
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
const KV =
  /(?<![\p{L}\d_])(?::?["']?)((?:date of birth|social security number|data urodzenia)|[\p{L}_][\p{L}\d_.[\]-]*)["']?\s*(?:=>|:|=)\s*(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|(\[|\{|[^\s,;&?}\]"']+))/giu;

const BARE_LITERAL = /^(?:null|nil|true|false|undefined)$/i;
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
    .replace(/\.$/, "")
    .replace(/([a-z])([A-Z])/g, "$1_$2")
    .replace(/[- ]/g, "_");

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
    !quoted &&
    /^(dob|birth_date|date_of_birth|data_urodzenia|geburtsdatum|birthday)$/i.test(key)
  ) {
    const date = input
      .slice(valueStart, valueStart + 50)
      .match(/^(?:\d{1,2}\s+\p{L}+|\p{L}+\s+\d{1,2}),?\s+\d{4}/u);
    if (date) return [field(key, date[0], valueStart, false)];
  }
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

export const scanKeyValues = (input: string): KeyValue[] => {
  const keyValues: KeyValue[] = [];
  for (const match of input.matchAll(KV)) {
    const key = match[1]!;
    const value = match[2] ?? match[3] ?? match[4];
    if (!value) continue;
    const quoted = match[4] === undefined;
    const valueStart = match.index + match[0].length - value.length - Number(quoted);
    const label = key.includes(" ") ? keyPath(key) : key;
    for (const member of expandValue(input, field(label, value, valueStart, quoted)))
      keyValues.push(member);
  }
  return keyValues;
};

const detectorFor = (key: string, detectors: Detector[]): Detector | undefined => {
  const canonical = keyPath(key);
  const leaf = canonical.split(".").at(-1)!;
  for (const candidate of new Set([key, canonical, leaf])) {
    const detector = detectors.find((detector) => detector.keys?.test(candidate));
    if (detector) return detector;
  }
  return undefined;
};

/** Values under PII-suggesting keys become key-context spans of that detector. */
export const detectByKey = (
  input: string,
  detectors: Detector[],
  keyValues = scanKeyValues(input),
): Span[] => {
  const spans: Span[] = [];
  const keyedDetectors = detectors.filter((detector) => detector.enabled && detector.keys);

  for (const keyValue of keyValues) {
    if (!keyValue.quoted && BARE_LITERAL.test(keyValue.value)) continue;
    const detector = detectorFor(keyValue.key, keyedDetectors);
    if (!detector) continue;
    if (
      detector.id === "username" &&
      /^user$/i.test(keyValue.key) &&
      !keyValue.quoted &&
      /^(?:retry|attempt|backoff)$/i.test(keyValue.value) &&
      /^ #?\d/.test(input.slice(keyValue.valueEnd, keyValue.valueEnd + 3))
    )
      continue;
    spans.push({
      start: keyValue.valueStart,
      end: keyValue.valueEnd,
      text: keyValue.value,
      type: detector.type,
      detector: detector.id,
      source: "key-context",
      score: 1,
    });
  }
  return spans;
};
