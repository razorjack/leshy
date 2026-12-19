import { isAffiliation } from "../companies.ts";
import { isInterfaceLabel, isOperationalLabel } from "../operational.ts";
import { isDisplayName, isTechnicalLabel } from "../names.ts";
import { field } from "../keyContext.ts";
import type { Records } from "./types.ts";

/** Formats whose field names are fixed codes: vCard, iCalendar, LDAP and HL7. */

const VCARD_FIELDS: Record<string, string[]> = {
  N: ["last_name", "first_name", "middle_name"],
  FN: ["full_name"],
  NICKNAME: ["nickname"],
  ORG: ["company"],
  BDAY: ["birth_date"],
  TEL: ["phone"],
  ADR: ["street", "street", "street", "city", "", "postcode"],
};

const addParts = (
  records: Records,
  names: string[],
  source: string,
  offset: number,
  separator: string,
): void => {
  let start = offset;
  for (const [index, part] of source.split(separator).entries()) {
    const name = names[index];
    const value = part.trim();
    if (name && value) records.fields.push(field(name, value, start + part.indexOf(value)));
    start += part.length + separator.length;
  }
};

const VCARD = /\bBEGIN:VCARD\b[\s\S]*?(?:\bEND:VCARD\b|$)/g;

const vcards = (input: string, records: Records): void => {
  for (const card of input.matchAll(VCARD)) {
    for (const line of card[0].matchAll(/^(?:item\d+\.)?([A-Z]+)((?:;[^:\r\n]*)?):([^\r\n]+)/dgm)) {
      const lineStart = card.index + line.index;
      const valueStart = card.index + line.indices![3]![0];
      records.syntax.push({ start: lineStart, end: valueStart });
      const names = VCARD_FIELDS[line[1]!];
      if (!names) continue;
      const uriLength = line[3]!.match(/^tel:/i)?.[0].length ?? 0;
      addParts(records, names, line[3]!.slice(uriLength), valueStart + uriLength, ";");
    }
  }
};

// A certificate subject uses CN for a host, so only a multi-word name counts.
const COMMON_NAME =
  /(?<![\p{L}\d_])CN=("?)(\p{Lu}[\p{L}\p{M}'’.-]*(?: \p{Lu}[\p{L}\p{M}'’.-]*){1,3})\1(?=[;:,+/\r\n]|$)/dgu;

// Distinguish an LDAP attribute separator from an escaped comma or a
// comma in an organization name in a loosely printed directory entry.
const DIRECTORY = /^[ \t]*dn:[ \t]*([a-z][\w-]*[ \t]*=[^\r\n]+)/dgim;
const ATTRIBUTE = /\\.|"(?:[^"\\]|\\.)*"|(?:^|[,;+])[ \t]*([a-z][\w-]*)[ \t]*=[ \t]*/gi;

// Only generic directory containers are metadata. An organizational
// unit can also name a business or a person.
const CONTAINER =
  /^(?:people|staff|employees|accounts|users|groups|computers|devices|services|service accounts|system|admins|administrators|contractors|workstations|servers)$/i;

export const scanDirectory = (input: string, records: Records) => {
  for (const entry of input.matchAll(DIRECTORY)) {
    const row = entry[1]!;
    const offset = entry.indices![1]![0];
    const attributes = Array.from(row.matchAll(ATTRIBUTE)).filter(
      (match) => match[1] !== undefined,
    );
    for (const [index, match] of attributes.entries()) {
      const key = match[1]!.toLowerCase();
      if (key !== "cn" && key !== "o" && key !== "ou") continue;
      const start = match.index + match[0].length;
      const value = row.slice(start, attributes[index + 1]?.index).trimEnd();
      const quoted = value.startsWith('"') && value.endsWith('"');
      const text = quoted ? value.slice(1, -1) : value;
      if (!text) continue;
      const valueStart = offset + start + Number(quoted);
      if ((key === "ou" && CONTAINER.test(text)) || (key === "cn" && isOperationalLabel(text))) {
        records.syntax.push({ start: valueStart, end: valueStart + text.length });
        continue;
      }
      if (key === "ou") continue;
      const name = text.replace(/\\(?:,|2c)/gi, " ");
      if (key === "cn" && (!isDisplayName(name) || isTechnicalLabel(name))) continue;
      records.fields.push(field(key === "cn" ? "full_name" : "company", text, valueStart));
    }
  }
};

const HL7_FIELDS: Record<string, Record<number, string>> = {
  PID: {
    2: "patient_id",
    3: "patient_id",
    4: "patient_id",
    5: "name",
    6: "name",
    7: "birth_date",
    9: "name",
    11: "address",
    13: "phone",
    14: "phone",
    18: "patient_id",
    19: "ssn",
    20: "drivers_license",
  },
  NK1: { 2: "name", 4: "address", 5: "phone", 6: "phone" },
};
const NAME_PARTS = ["last_name", "first_name", "middle_name"];
const ADDRESS_PARTS = ["street", "street", "city", "", "postcode"];

const hl7Segment = (records: Records, segment: string, offset: number): void => {
  const names = HL7_FIELDS[segment.slice(0, 3)]!;
  let start = offset;
  for (const [index, raw] of segment.split("|").entries()) {
    const name = names[index];
    if (name === "name") addParts(records, NAME_PARTS, raw, start, "^");
    else if (name === "address") addParts(records, ADDRESS_PARTS, raw, start, "^");
    else if (name) addParts(records, [name], raw, start, "^");
    start += raw.length + 1;
  }
};

// A signature can put a job title or a street address between the
// company and the email. Leave that optional line to its own detector.
const SIGNATURE =
  /^(?=[ \t]*(\p{L}[\p{L}\p{M}’'. -]{2,109})\r?\n[ \t]*(\p{L}[^\r\n@]{2,159})\r?\n(?:[^\r\n@]{1,160}\r?\n)?[ \t]*(?:(?:e-?mail|contact):[ \t]*)?<?[^\s<>@]+@[^\s<>@]+)/dgimu;
const CONTACT_ROW =
  /(?:^|[:(;|])[ \t]*(\p{L}[\p{L}\p{M}’'. -]{2,109})[;|][ \t]*(\p{L}[^;|\r\n@]{2,159})[;|][ \t]*<?[^\s<>@;|]+@[^\s<>@;|]+/dgmu;
const SIGN_OFF =
  /^(?:(?:kind|best|warm|many|sincere) (?:regards|wishes|thanks)|thank you|thanks|regards|cheers|sincerely|all the best|sent from|mit freundlichen|pozdrawiam serdecznie)\b/i;

const contactCards = (input: string, records: Records) => {
  if (!input.includes("@")) return;
  for (const pattern of [SIGNATURE, CONTACT_ROW]) {
    for (const match of input.matchAll(pattern)) {
      const company = match[2]!.trimEnd();
      if (!isAffiliation(company)) continue;
      records.fields.push(field("company", company, match.indices![2]![0]));
      const text = match[1]!.trimEnd();
      if (
        !isDisplayName(text) ||
        isTechnicalLabel(text) ||
        isInterfaceLabel(text) ||
        SIGN_OFF.test(text)
      )
        continue;
      records.fields.push(field("full_name", text, match.indices![1]![0]));
    }
  }
};

export const scanContacts = (input: string, records: Records): void => {
  vcards(input, records);
  contactCards(input, records);
  for (const match of input.matchAll(COMMON_NAME))
    records.fields.push(field("full_name", match[2]!, match.indices![2]![0]));
  for (const segment of input.matchAll(/^(?:PID|NK1)\|[^\r\n]*/gm))
    hl7Segment(records, segment[0], segment.index);
};
