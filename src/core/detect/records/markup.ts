import { isOperationalLabel } from "../operational.ts";
import { isMailName, mailInstructions } from "../names.ts";
import { field, isBareLiteral, scanKeyValues, type KeyValue } from "../keyContext.ts";
import { addRow } from "./tables.ts";
import type { Cell, IsField, Records } from "./types.ts";

const addTrimmed = (records: Records, key: string, raw: string, rawStart: number): void => {
  const value = raw.trim();
  if (!value || isBareLiteral(value)) return;
  records.fields.push(field(key, value, rawStart + raw.indexOf(value)));
};

const ELEMENT = /<((?:[\w-]+:)?([\w.-]+))(?:\s[^<>]*)?>([^<>]*)<\/\1>/dg;
const CDATA = /<((?:[\w-]+:)?([\w.-]+))(?:\s[^<>]*)?>\s*<!\[CDATA\[([^\]]*)\]\]>\s*<\/\1>/dg;

const elements = (input: string, records: Records): void => {
  for (const pattern of [ELEMENT, CDATA]) {
    for (const tag of input.matchAll(pattern))
      addTrimmed(records, tag[2]!, tag[3]!, tag.indices![3]![0]);
  }
};

// On these elements `name` identifies a control or a setting, never a person.
const NAMING_TAG =
  /^(?:input|select|textarea|button|form|meta|param|property|field|attribute|setting|slot|iframe|arg|env|var|testcase|testsuite|metric|string)$/i;
const OPEN_TAG = /<([\w:-]+)(\s[^<>]*?)\/?>([^<>]*)/dg;

const MAILBOX = /"([^"\r\n]{3,110})"[ \t]*<[^<>\s@]+@[^<>\s@]+>/dg;
const MAIL_LINK = /\[([^[\]\r\n]{3,110})\]\(mailto:[^()\s?@]+@[^()\s?@]+/dgi;

const LINK_ACTION =
  /^(?:get|talk|join|ask|report|submit|apply|subscribe|unsubscribe|drop|file|leave|give)\b/i;

const mailLabels = (input: string, records: Records) => {
  for (const { action, start } of mailInstructions(input))
    records.syntax.push({ start: action, end: start });
  for (const pattern of [MAILBOX, MAIL_LINK]) {
    for (const match of input.matchAll(pattern)) {
      const text = match[1]!.trim();
      const [start, end] = match.indices![1]!;
      if (pattern === MAIL_LINK && LINK_ACTION.test(text)) continue;
      if (isMailName(text)) addTrimmed(records, "full_name", match[1]!, start);
      else if (isOperationalLabel(text)) records.syntax.push({ start, end });
    }
  }
};

// Links often repeat a person's name in the tooltip or accessible label.
// A mail target alone is also common on generic actions such as "Contact us".
const mailContact = (tag: RegExpExecArray, attributes: KeyValue[], records: Records) => {
  if (
    !attributes.some(
      (pair) => /^href$/i.test(pair.key) && /^mailto:[^<>\s?@]+@[^<>\s?@]+/i.test(pair.value),
    )
  )
    return;
  const text = tag[3]!.trim();
  if (!isMailName(text)) return;
  const labels = attributes.filter(
    (pair) => /^(?:title|aria-label)$/i.test(pair.key) && pair.value.trim() === text,
  );
  if (!labels.length) return;
  for (const label of labels)
    addTrimmed(records, "full_name", label.value, tag.indices![2]![0] + label.valueStart);
  addTrimmed(records, "full_name", tag[3]!, tag.indices![3]![0]);
};

/** `<input name="phone" value="…">`, `<field name="phone">…</field>`, `<given value="…"/>`. */
const namedTags = (input: string, records: Records, isField: IsField): void => {
  for (const tag of input.matchAll(OPEN_TAG)) {
    const attributes = scanKeyValues(tag[2]!);
    if (/^a$/i.test(tag[1]!)) mailContact(tag, attributes, records);
    const attributesStart = tag.indices![2]![0];
    const namesControl = NAMING_TAG.test(tag[1]!);
    const label = attributes.find((pair) => {
      if (!/^(?:name|key|id|property|field)$/i.test(pair.key)) return false;
      return namesControl || isField(pair.value);
    });
    const value = attributes.find((pair) => /^(?:value|content)$/i.test(pair.key));
    const key = label?.value ?? tag[1]!.split(":").at(-1)!;
    if (label) {
      const start = attributesStart + label.valueStart;
      records.labels.push({ start, end: start + label.value.length });
    }
    if (value) records.fields.push(field(key, value.value, attributesStart + value.valueStart));
    if (label) addTrimmed(records, key, tag[3]!, tag.indices![3]![0]);
  }
};

// The second element sits in a lookahead so that it can label the one after it.
const LABEL_THEN_VALUE =
  /<(dt|th|td|key|label|strong|b|span)\b[^<>]*>([^<>]{1,60})<\/\1>:?\s*(?=<(?:dd|td|string|integer|date|real|span|div|p)\b[^<>]*>([^<>]+)<\/)/dg;

const adjacentTags = (input: string, records: Records, isField: IsField): void => {
  for (const match of input.matchAll(LABEL_THEN_VALUE)) {
    const label = match[2]!.trim().replace(/:$/, "");
    if (!isField(label)) continue;
    const [start, end] = match.indices![2]!;
    records.syntax.push({ start, end });
    addTrimmed(records, label, match[3]!, match.indices![3]![0]);
  }
};

const htmlCells = (row: string, offset: number, tag: "td" | "th"): Cell[] =>
  Array.from(row.matchAll(new RegExp(`<${tag}\\b[^<>]*>([^<>]*)</${tag}>`, "dg")), (match) => {
    const value = match[1]!.trim();
    return { value, start: offset + match.indices![1]![0] + match[1]!.indexOf(value) };
  });

const htmlTables = (input: string, records: Records, isField: IsField): void => {
  let headers: Cell[] = [];
  for (const row of input.matchAll(/<tr\b[^<>]*>([\s\S]*?)<\/tr>/dg)) {
    const rowStart = row.indices![1]![0];
    const names = htmlCells(row[1]!, rowStart, "th");
    const cells = htmlCells(row[1]!, rowStart, "td");
    if (names.length > 1 && names.some((name) => isField(name.value))) headers = names;
    else if (cells.length === headers.length && cells.length > 0) addRow(records, headers, cells);
  }
};

const MULTIPART =
  /\bContent-Disposition:[^\r\n]*?\bname="([^"]+)"[^\r\n]*\r?\n(?:[\w-]+:[^\r\n]*\r?\n)*\r?\n([^\r\n]*)/dgi;

const multipart = (input: string, records: Records): void => {
  for (const part of input.matchAll(MULTIPART)) {
    const [start, end] = part.indices![1]!;
    records.labels.push({ start, end });
    addTrimmed(records, part[1]!, part[2]!, part.indices![2]![0]);
  }
};

const BLOCK_SCALAR = /^([ \t]*)(?:- )?([\p{L}_][\w.-]*):[ \t]*[|>][+-]?[ \t]*\r?\n/gmu;

/** `address: |` puts the value on the more deeply indented lines below it. */
const yamlBlocks = (input: string, records: Records): void => {
  for (const header of input.matchAll(BLOCK_SCALAR)) {
    const indent = header[1]!.length;
    let start = header.index + header[0].length;
    while (start < input.length) {
      const newline = input.indexOf("\n", start);
      const end = newline < 0 ? input.length : newline;
      const line = input.slice(start, end);
      const depth = line.length - line.trimStart().length;
      if (line.trim() && depth <= indent) break;
      addTrimmed(records, header[2]!, line, start);
      start = end + 1;
    }
  }
};

/** A header on its own line followed by `- member` lines. */
const yamlLists = (input: string, records: Records): void => {
  let label = "";
  for (const line of input.matchAll(/^[^\r\n]+/gm)) {
    const header = line[0].match(/^\s*([\w.-]+):\s*$/);
    if (header) {
      label = header[1]!;
      continue;
    }
    if (!label) continue;
    const member = line[0].match(/^\s*-\s+(['"]?)(.+?)\1\s*$/d);
    if (!member) {
      label = "";
      continue;
    }
    const start = line.index + member.indices![2]![0];
    records.fields.push(field(label, member[2]!, start, Boolean(member[1])));
  }
};

export const scanMarkup = (input: string, records: Records, isField: IsField): void => {
  if (input.includes("<")) {
    elements(input, records);
    namedTags(input, records, isField);
    adjacentTags(input, records, isField);
    htmlTables(input, records, isField);
  }
  if (input.includes("@")) mailLabels(input, records);
  multipart(input, records);
  yamlBlocks(input, records);
  yamlLists(input, records);
};
