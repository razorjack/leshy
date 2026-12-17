import type { CustomDetector, KeyDetector, StructuralDetector } from "../../types.ts";
import { generators } from "../../generate/generators.ts";
import { afterLabel } from "./labelled.ts";

const ACCOUNT_KEY =
  /(?:^|_)(?:(?:bank_?)?(?:account|acct)_?(?:number|num|no)|bank_?account|routing_?number|sort_?code)$/i;

export const account: KeyDetector = {
  id: "account",
  label: "Bank account",
  type: "account",
  kind: "key",
  enabled: true,
  keys: new RegExp(`${ACCOUNT_KEY.source}|(?:^|_)(?:account|acct)$`, "i"),
  // `account` alone often holds a name or a plan.
  accepts: (value, key) => ACCOUNT_KEY.test(key) || /^\d[\d -]{6,}$/.test(value),
  generate: generators.identifier,
};

// Ethereum, Bech32 and Base58. The last has no prefix beyond its first digit,
// so it must mix cases and digits the way a Base58 hash does.
export const wallet: StructuralDetector = {
  id: "wallet",
  label: "Crypto wallet",
  type: "account",
  kind: "structural",
  enabled: true,
  match:
    /(?<![\w/+])(?:0x[\da-fA-F]{40}|bc1[ac-hj-np-z02-9]{11,71}|(?=[1-9A-Za-z]*[a-z])(?=[1-9A-Za-z]*[A-Z])(?=.{2,}\d)[13][1-9A-HJ-NP-Za-km-z]{25,34})(?![\w/+=])/g,
  heuristic: true,
  validate: (text) => !text.startsWith("1") || (text.match(/\d/g)?.length ?? 0) >= 3,
  generate: generators.identifier,
};

// One vocabulary for `passport_number`, `"Passport number":` and a label with
// no separator. `id` and `number` alone never qualify.
const IDENTITY = [
  "passport",
  "national",
  "insurance",
  "social_?insurance",
  "health_?(?:card|insurance)",
  "medical_?record",
  "identity(?:_?card)?",
  "id_?card",
  "student",
  "patient",
  "employee",
  "member(?:ship)?",
  "driver[s]?_?licen[cs]e",
  "tax",
  "vat",
].join("|");

export const identityNumber: KeyDetector = {
  id: "identity-number",
  label: "Personal identifier",
  type: "identifier",
  kind: "key",
  enabled: true,
  keys: new RegExp(
    `(?:^|_)(?:mrn|(?:${IDENTITY})(?:_?(?:number|num|no|id))?|(?:id|document|policy|taxpayer)_?(?:number|no)|e?tin|ein|itin|(?:ssn_?|card_?|^)last_?(?:4|four)|(?:house|building|apartment|apt|flat)_?(?:number|no)?)$`,
    "i",
  ),
  accepts: (value) => /\d/.test(value),
  generate: generators.identifier,
};

export const device: KeyDetector = {
  id: "device",
  label: "Device or vehicle identifier",
  type: "identifier",
  kind: "key",
  enabled: true,
  keys: /(?:^|_)(?:imei|imsi|iccid|meid|udid|idf[av]|gaid|aaid|adid|vin|serial_?(?:number|no)|(?:licen[cs]e|registration)_?(?:plate|number)|plate(?:_?(?:number|no))?|(?:device|android|advertising|visitor|installation)_?(?:id|uuid)|(?:device|browser)_?fingerprint|(?:computer|device|machine)_?name|(?:wifi_?)?ssid)$/i,
  generate: generators.identifier,
};

const IDENTIFIER_LABEL = String.raw`\b(?:passport|mrn|imei|imsi|vin|medical record|patient id|employee id|member id|insurance|policy|driver'?s licen[cs]e|licen[cs]e plate|plate|tax id|vat(?: id)?|ein|tin|national id)`;
const IDENTIFIER_VALUE = String.raw`(?=[A-Z \d-]*\d[A-Z \d-]*\d)[A-Z\d]{1,20}(?:[ -](?:[A-Z]{1,3}|[A-Z\d]*\d[A-Z\d]*)(?![\p{L}\d])){0,4}`;

/** "passport AB3954123 scanned": the label stands before the value without a separator. */
export const labelledIdentifier: CustomDetector = {
  id: "labelled-identifier",
  label: "Personal identifier in text",
  type: "identifier",
  kind: "custom",
  enabled: true,
  match: (input) =>
    afterLabel(input, IDENTIFIER_LABEL, IDENTIFIER_VALUE).filter(
      (hit) => hit.text.replace(/[ -]/g, "").length >= 6,
    ),
  generate: generators.identifier,
};

const MASKED =
  /(?<![\w*])(?:\d{4,6}[ -]?(?:[*•xX]{2,6}[ -]?){1,3}\d{2,4}|(?:[*•]{4}[ -]?){1,3}\d{3,4}|[xX]{4}(?:[ -]?[xX]{4}){0,2}[ -]?\d{4})(?!\w)/g;

/** A partly masked card or ID still narrows the owner down to a few people. */
export const maskedNumber: StructuralDetector = {
  id: "masked-number",
  label: "Partly masked number",
  type: "identifier",
  kind: "structural",
  enabled: true,
  match: MASKED,
  generate: generators.identifier,
};

export const lastDigits: CustomDetector = {
  id: "last-digits",
  label: "Last digits of a number",
  type: "identifier",
  kind: "custom",
  enabled: true,
  match: (input) =>
    afterLabel(
      input,
      String.raw`\b(?:ending|ends)(?: in| with)?|\blast (?:4|four)(?: digits)?(?: of \w+)?(?: (?:is|are))?`,
      String.raw`\d{4}(?!\d)`,
    ),
  generate: generators.identifier,
};
