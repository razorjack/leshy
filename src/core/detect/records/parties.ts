import { isAffiliation } from "../companies.ts";
import { field } from "../keyContext.ts";
import type { Records } from "./types.ts";

const BILLING =
  /(?<![\p{L}\d_])(?:bill(?:ed)? to|invoiced to|invoice (?:for|to)|issued to|payment (?:from|to)|rechnung (?:an|für)|faktura dla|wystawiono dla)(?:[ \t]*:[ \t]*|[ \t]+)/giu;
const ENTITY = /^\p{L}[\p{L}\p{M}’'&.,\d \t-]{1,159}(?=$|[\r\n|;:)"!?])/u;

// A dot between words can be part of a legal form, as in "Sp. z o.o."
// or "GmbH & Co. KG". Stop at a sentence break before another party.
const STOP = /(?<!\bSp)(?<!\bCo)\.(?=\s|$)/iu;
const companyAt = (input: string, start: number) => {
  const match = ENTITY.exec(input.slice(start, start + 161));
  if (!match) return;
  const text = match[0].split(STOP, 1)[0]!.trimEnd();
  if (isAffiliation(text)) return text;
};

export const scanParties = (input: string, records: Records) => {
  for (const match of input.matchAll(BILLING)) {
    const start = match.index + match[0].length;
    const company = companyAt(input, start);
    if (!company) continue;
    records.syntax.push({ start: match.index, end: start });
    records.fields.push(field("company", company, start));
  }
};
