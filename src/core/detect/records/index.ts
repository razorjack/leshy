import { scanWidgets } from "./widgets.ts";
import type { Detector } from "../../types.ts";
import { isRoleLabel } from "../operational.ts";
import { detectorForField, field } from "../keyContext.ts";
import { scanAssignments } from "./assignments.ts";
import { scanBoxes } from "./boxes.ts";
import { scanContacts, scanDirectory } from "./contacts.ts";
import { scanDeclarations } from "./declarations.ts";
import { scanHttp } from "./http.ts";
import { scanLiterals } from "./literals.ts";
import { scanMarkup } from "./markup.ts";
import { scanPairs } from "./pairs.ts";
import { scanParties } from "./parties.ts";
import { scanSql } from "./sql.ts";
import { scanTables } from "./tables.ts";
import type { IsField, Records } from "./types.ts";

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

export const scanRecords = (
  input: string,
  detectors: Detector[],
  source: "raw" | "decoded" = "raw",
): Records => {
  const records: Records = {
    fields: [],
    syntax: [],
    printedSyntax: [],
    captions: [],
    labels: [],
    syntaxStarts: new Set(),
  };
  const isField = fieldTest(detectors);
  scanTables(input, records, isField);
  if (source === "raw") scanBoxes(input, records, isField);
  scanWidgets(input, records);
  scanSql(input, records, isField);
  scanDeclarations(input, records);
  scanHttp(input, records);
  scanPairs(input, records, isField);
  scanMarkup(input, records, isField);
  scanContacts(input, records);
  scanAssignments(input, records);
  scanParties(input, records);
  scanLiterals(input, records);
  // LDAP owns its escapes. Decoding a literal backslash twice can turn
  // an attribute separator into part of the preceding name.
  if (source === "raw") scanDirectory(input, records);
  paths(input, records);
  speakers(input, records);
  for (const entry of records.fields) {
    if (isRoleLabel(entry.key, entry.value))
      records.syntax.push({ start: entry.valueStart, end: entry.valueEnd });
  }
  return records;
};
