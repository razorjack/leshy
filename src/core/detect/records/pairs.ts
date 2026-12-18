import { field, scanKeyValues, type KeyValue } from "../keyContext.ts";
import type { IsField, Records } from "./types.ts";

/** An object without nested objects. Braces inside strings do not end it. */
const FLAT_OBJECT = /\{((?:[^{}"]|"(?:[^"\\]|\\.)*")*)\}/g;

const LABEL_KEY =
  /^(?:key|field|path|name|header|attribute|property|param(?:eter)?|column|system)$/i;
const VALUE_KEY = /^(?:value|old|new|before|after|from|to|text|content|old_?value|new_?value)$/i;

/**
 * A `name` next to a `value` can hold a person (`{"name":"Anna","value":42}`)
 * or a field (`{"name":"phone","value":"…"}`). Only a known field or the
 * spelling of a header or parameter is read as the latter.
 */
const namesField = (label: string, isField: IsField): boolean =>
  isField(label) ||
  /^[\w.$[\]:-]*[-_.[\]:$][\w.$[\]:-]*$/.test(label) ||
  /^(?:accept|host|cookie|authorization|origin|referer|connection|page|limit|offset|sort|order|query|locale|lang|format|utf8)$/i.test(
    label,
  );

const labelledValues = (
  pairs: KeyValue[],
  offset: number,
  records: Records,
  isField: IsField,
): void => {
  const label = pairs.find((pair) => LABEL_KEY.test(pair.key));
  const values = pairs.filter((pair) => VALUE_KEY.test(pair.key));
  if (!label || values.length === 0) return;
  const name = label.value.split("/").at(-1)!;
  if (/^name$/i.test(label.key) && !namesField(name, isField)) return;

  records.labels.push({ start: offset + label.valueStart, end: offset + label.valueEnd });
  for (const pair of values) {
    const start = offset + pair.valueStart;
    const credential = pair.value.match(/^\w[\w-]*\s+(\S+)$/d);
    if (/authorization$/i.test(name) && credential)
      records.fields.push(field("auth_token", credential[1]!, start + credential.indices![1]![0]));
    else if (/cookie$/i.test(name)) records.fields.push(field("cookie_value", pair.value, start));
    else records.fields.push(field(name, pair.value, start, pair.quoted));
  }
};

// FHIR and some directories split a name into `given` and `family`. Either key
// alone is too common to claim: a font and a socket have a family as well.
const humanName = (pairs: KeyValue[], offset: number, records: Records): void => {
  const isPart = (pair: KeyValue): boolean => /^(?:given|family)$/i.test(pair.key);
  const keys = new Set(pairs.filter(isPart).map((pair) => pair.key.toLowerCase()));
  if (keys.size < 2) return;
  for (const pair of pairs.filter(isPart))
    records.fields.push(field("last_name", pair.value, offset + pair.valueStart));
};

const flatObjects = (input: string, records: Records, isField: IsField): void => {
  for (const match of input.matchAll(FLAT_OBJECT)) {
    const body = match[1]!;
    if (!/key|field|path|name|header|attribute|property|param|column|system|given/i.test(body))
      continue;
    const pairs = scanKeyValues(body);
    labelledValues(pairs, match.index + 1, records, isField);
    humanName(pairs, match.index + 1, records);
  }
};

const PARENT =
  /(?<![\p{L}\d_])["']?([\p{L}_][\p{L}\d_-]{0,60})["']?\s*(?:=>|[:=])?\s*\{([^{}]*)\}/gu;
const INNER_VALUE = /^(?:number|value|raw|text|formatted|national|international|e164|full)$/i;
const INNER_NAME = /^(?:first|last|middle|given|family)$/i;

/** `"phone":{"number":"…"}` and `name { first: "…" }`: the parent names the value. */
const nestedValues = (input: string, records: Records): void => {
  for (const match of input.matchAll(PARENT)) {
    const parent = match[1]!;
    const bodyStart = match.index + match[0].length - match[2]!.length - 1;
    for (const pair of scanKeyValues(match[2]!)) {
      const start = bodyStart + pair.valueStart;
      if (INNER_VALUE.test(pair.key)) records.fields.push(field(parent, pair.value, start));
      if (INNER_NAME.test(pair.key) && /name$/i.test(parent))
        records.fields.push(field("full_name", pair.value, start));
    }
  }
};

// In a typed record, display can name a person. In a UI object it
// usually describes a control or layout instead.
const displayNames = (input: string, records: Records): void => {
  if (!/display/i.test(input)) return;
  const person =
    /\b(?:person|customer|employee|user|patient|member|contact)\s*(?:\(([^(){}]*)\)|\{([^(){}]*)\})/gi;
  for (const record of input.matchAll(person)) {
    const body = record[1] ?? record[2]!;
    const offset = record.index + record[0].length - body.length - 1;
    for (const pair of scanKeyValues(body)) {
      if (!pair.quoted || !/^display$/i.test(pair.key)) continue;
      if (!/^\p{L}[\p{L}\p{M}’'.-]*(?:[ \t]+\p{L}[\p{L}\p{M}’'.-]*){1,4}$/u.test(pair.value))
        continue;
      records.fields.push(field("full_name", pair.value, offset + pair.valueStart));
    }
  }
};

/** Clojure and EDN maps separate a key from its value with a space. */
const ednMaps = (input: string, records: Records): void => {
  for (const match of input.matchAll(/(?<=[{,\s]):([\p{L}][\p{L}\d_?/-]{0,60})\s+"([^"\n]*)"/dgu))
    if (match[2]) records.fields.push(field(match[1]!, match[2], match.indices![2]![0]));
};

export const scanPairs = (input: string, records: Records, isField: IsField): void => {
  flatObjects(input, records, isField);
  nestedValues(input, records);
  displayNames(input, records);
  ednMaps(input, records);
};
