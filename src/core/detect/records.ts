import { field, scanKeyValues, type KeyValue } from "./keyContext.ts";

interface Range {
  start: number;
  end: number;
}
interface Records {
  fields: KeyValue[];
  syntax: Range[];
}

const cells = (line: string, offset: number, separator: string): KeyValue[] => {
  const columns: KeyValue[] = [];
  let start = 0;
  let quote = "";
  for (let index = 0; index <= line.length; index++) {
    const char = line[index];
    if (quote) {
      if (char === quote && line[index + 1] === quote) index++;
      else if (char === quote) quote = "";
      continue;
    }
    if (index === start && (char === '"' || char === "'")) quote = char;
    if (index !== line.length && char !== separator) continue;
    const raw = line.slice(start, index).trimEnd();
    const quoted = /^(['"]).*\1$/.test(raw);
    const value = quoted ? raw.slice(1, -1) : raw;
    columns.push(field("", value, offset + start + Number(quoted), quoted));
    start = index + 1;
    while (line[start] === " ") start++;
  }
  return quote ? [] : columns;
};

const rowFields = (records: Records, headers: KeyValue[], row: KeyValue[]) => {
  if (row.length !== headers.length) return;
  for (const [index, column] of row.entries()) {
    if (!column.value || /^\$\d+$/.test(column.value)) continue;
    records.fields.push({ ...column, key: headers[index]!.value });
  }
};

const tableFields = (input: string, records: Records) => {
  if (!input.includes("\n")) return;
  const header = input.slice(0, input.indexOf("\n")).trimEnd();
  const separator = header.includes("\t") ? "\t" : ",";
  if (!header.includes(separator)) return;
  const headers = cells(header, 0, separator);
  if (!headers.length || !headers.every((column) => /^[\p{L}_][\p{L}\d_. -]*$/u.test(column.value)))
    return;
  records.syntax.push({ start: 0, end: header.length });
  for (const line of input.matchAll(/[^\r\n]+/g)) {
    if (line.index === 0) continue;
    rowFields(records, headers, cells(line[0], line.index, separator));
  }
};

const sqlFields = (input: string, records: Records) => {
  for (const table of input.matchAll(/\b(?:FROM|JOIN|UPDATE)\s+"?[\w.]+"?|"[\w.]+"\."[\w.]+"/g)) {
    records.syntax.push({ start: table.index, end: table.index + table[0].length });
  }
  const insert = /\binsert\s+into\s+[\w."\x60]+\s*\(([^()]+)\)\s*values\s*/gi;
  const tuple = /\(((?:'(?:(?:'')|[^'])*'|[^'()])*)\)\s*(?:,\s*)?/y;
  for (const match of input.matchAll(insert)) {
    const headers = cells(match[1]!, 0, ",");
    tuple.lastIndex = match.index + match[0].length;
    records.syntax.push({ start: match.index, end: tuple.lastIndex });
    let row;
    while ((row = tuple.exec(input))) {
      rowFields(records, headers, cells(row[1]!, row.index + 1, ","));
      if (!row[0].trimEnd().endsWith(",")) break;
    }
  }
  for (const bind of input.matchAll(/\[\s*"([\w.]+)"\s*,\s*"([^"]+)"\s*\]/dg)) {
    const start = bind.indices![2]![0];
    records.syntax.push({ start: bind.index, end: start });
    records.fields.push(field(bind[1]!, bind[2]!, start));
  }
};

const changes = (input: string, records: Records) => {
  if (!/["'](?:field|key|path)["']\s*:/.test(input)) return;
  for (const match of input.matchAll(/\{[^{}]*\}/g)) {
    const pairs = scanKeyValues(match[0]);
    const label = pairs.find((pair) => /^(?:key|field|path)$/.test(pair.key));
    if (!label) continue;
    const key = label.value.split("/").at(-1)!;
    for (const pair of pairs) {
      if (!/^(?:value|old|new|before|after)$/.test(pair.key)) continue;
      records.fields.push(field(key, pair.value, match.index + pair.valueStart, pair.quoted));
    }
  }
};

const labeledFields = (input: string, records: Records) => {
  for (const tag of input.matchAll(/<([\w.-]+)>\s*([^<>]+?)\s*<\/\1>/dg)) {
    records.fields.push(field(tag[1]!, tag[2]!, tag.indices![2]![0]));
  }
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
    records.fields.push(
      field(label, member[2]!, line.index + member.indices![2]![0], Boolean(member[1])),
    );
  }
};

const speakers = (input: string, records: Records) => {
  const turns =
    /(?:^|[",[])\s*(\p{Lu}[\p{L}\p{M}'’-]+(?:[ \t]+\p{Lu}[\p{L}\p{M}'’-]+){1,3}):[ \t]/dgmu;
  for (const turn of input.matchAll(turns)) {
    const start = turn.indices![1]![0];
    const prefix = input.slice(Math.max(0, start - 200), start);
    if (!/"(?:messages|transcript|chat)"\s*:\s*\[[^\]]*$/i.test(prefix)) continue;
    if (/^(?:Bad Request|Server Error|Access Denied|Invalid Request)$/i.test(turn[1]!)) continue;
    records.fields.push(field("full_name", turn[1]!, start));
  }
};

const paths = (input: string, records: Records) => {
  for (const path of input.matchAll(
    /(?:\/(?:home|Users)\/|[a-z]:\\+Users\\+)([^\\/"'\s]+)(?:[\\/][^\s"']*)?/dgi,
  )) {
    records.fields.push(field("username", path[1]!, path.indices![1]![0]));
    records.syntax.push({ start: path.index, end: path.index + path[0].length });
  }
};

export const scanRecords = (input: string): Records => {
  const records: Records = { fields: [], syntax: [] };
  tableFields(input, records);
  sqlFields(input, records);
  changes(input, records);
  labeledFields(input, records);
  paths(input, records);
  speakers(input, records);
  return records;
};
