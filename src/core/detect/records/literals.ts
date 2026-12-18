import { isGivenName } from "../../generate/givenNames.ts";
import { hasLegalForm, isBusinessName } from "../companies.ts";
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

export const scanLiterals = (input: string, records: Records) => {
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
