import type { Detector } from "../../types.ts";
import { detectorForField, field, scanKeyValues } from "../keyContext.ts";
import { scanSql } from "./sql.ts";
import { scanTables } from "./tables.ts";
import type { IsField, Records } from "./types.ts";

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

/** Asking every detector about every cell is slow on a large table; names repeat. */
const fieldTest = (detectors: Detector[]): IsField => {
  const known = new Map<string, boolean>();
  return (name) => {
    const cached = known.get(name);
    if (cached !== undefined) return cached;
    // `accepts` judges values, so a header is looked up without it.
    const claimed = detectorForField(field(name, "", 0), detectors, false) !== undefined;
    known.set(name, claimed);
    return claimed;
  };
};

export const scanRecords = (input: string, detectors: Detector[]): Records => {
  const records: Records = { fields: [], syntax: [], labels: [] };
  const isField = fieldTest(detectors);
  scanTables(input, records, isField);
  scanSql(input, records, isField);
  changes(input, records);
  labeledFields(input, records);
  paths(input, records);
  speakers(input, records);
  return records;
};
