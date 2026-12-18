import { isGivenName } from "../../generate/givenNames.ts";
import { hasLegalForm, isAffiliation, isBusinessName } from "../companies.ts";
import { isEverydayWord } from "../everydayWords.ts";
import { field } from "../keyContext.ts";
import { isTechnicalLabel } from "../names.ts";
import { isInterfaceLabel } from "../operational.ts";
import type { Records } from "./types.ts";

// Quoted list members and call arguments can contain customer data even
// when their field is unknown. Require delimiters on both sides.
const LITERAL =
  /(?:[(,[]|(?<![\p{L}\p{M}\d_])(?:previous|next|before|after|from|to|value|text|title)["']?[ \t]*[:=])[ \t]*(["'])(\p{L}(?:[\p{L}\p{M}\d ’&.,-]|(?:\\'|''|')(?=\p{L})){1,159})\1(?=[ \t]*(?:[,)\]}]|\r?$))/dgimu;

const PERSONAL =
  /^\p{L}[\p{L}\p{M}'’-]+(?:[ \t]+(?:da|de|del|der|di|el|la|van|von|bin|al)){0,2}[ \t]+\p{L}[\p{L}\p{M}'’-]+$/iu;
const knownPerson = (text: string) => {
  if (!PERSONAL.test(text) || isTechnicalLabel(text)) return false;
  const given = text.split(/[ \t]/)[0]!.normalize("NFC");
  return !isEverydayWord(given) && isGivenName(given);
};

// Slashes and arrows separate parties only when delimited as values.
// Detect each name independently. A nearby person does not establish
// that an arbitrary setting or label is a company.
const TRANSITION = /(?<![ \t])[ \t]+(?:→|↔|⇒|->|\/)[ \t]+/g;
const LEFT = /(?:^|[\r\n:=|;"(\]])[ \t]*(\p{L}[\p{L}\p{M}\d ’'&.,-]{1,159})$/du;
const RIGHT = /^(\p{L}[\p{L}\p{M}\d ’'&.,-]{1,159}?)(?=[ \t]*(?:$|["\r\n|;)\](]))/du;

const transitionParty = (text: string, start: number, other: string, records: Records) => {
  if (isInterfaceLabel(text)) return;
  const company = hasLegalForm(text) || (isAffiliation(text) && knownPerson(other));
  if (!company && !knownPerson(text)) return;
  records.fields.push(field(company ? "company" : "full_name", text, start));
};

const transitions = (input: string, records: Records) => {
  for (const match of input.matchAll(TRANSITION)) {
    const before = input.slice(Math.max(0, match.index - 180), match.index);
    const after = match.index + match[0].length;
    const left = LEFT.exec(before)?.[1];
    const right = RIGHT.exec(input.slice(after, after + 180))?.[1];
    if (!left || !right) continue;
    // A one-word environment or branch after a slash is weak evidence.
    if (!/[ \t]/.test(left) && !isAffiliation(left)) continue;
    if (!/[ \t]/.test(right) && !isAffiliation(right)) continue;
    transitionParty(left, match.index - left.length, right, records);
    transitionParty(right, after, left, records);
  }
};

export const scanLiterals = (input: string, records: Records) => {
  transitions(input, records);
  for (const match of input.matchAll(LITERAL)) {
    const raw = match[2]!;
    const text = raw.replace(/\\'|''/g, "'");
    if (isInterfaceLabel(text)) continue;
    const start = match.indices![2]![0];
    const company = hasLegalForm(text) || (text.includes(", ") && isBusinessName(text));
    if (!company && !knownPerson(text)) continue;
    records.fields.push(field(company ? "company" : "full_name", raw, start));
  }
};
