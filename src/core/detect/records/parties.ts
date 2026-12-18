import { isAffiliation } from "../companies.ts";
import { field } from "../keyContext.ts";
import { isPersonalName } from "../names.ts";
import { isInterfaceLabel } from "../operational.ts";
import type { Records } from "./types.ts";

const BILLING =
  /(?<![\p{L}\d_])(?:bill(?:ed)? to|invoiced to|invoice (?:for|to)|issued to|payment (?:from|to)|rechnung (?:an|für)|faktura dla|wystawiono dla)(?:[ \t]*:[ \t]*|[ \t]+)/giu;
const EMPLOYMENT =
  /(?<![\p{L}\d_])(?:works (?:at|for)|is employed by|arbeitet (?:bei|für)|ist angestellt bei|pracuje (?:w|dla))[ \t]+/giu;
const SUBJECT = /(?:^|[\r\n|>\]":])[ \t]*([\p{L}\p{M}'’ -]{3,110}?)[ \t]+$/du;
const ARTICLE = /^(?:a|an|the|this|that|my|our|your|every|each|new|all|no|it|we|any) /i;

const employee = (input: string, records: Records, end: number) => {
  const offset = Math.max(0, end - 160);
  const match = SUBJECT.exec(input.slice(offset, end));
  const person = match?.[1];
  if (!match || !person || ARTICLE.test(person) || isInterfaceLabel(person)) return;
  if (!isPersonalName(person)) return;
  records.fields.push(field("full_name", person, offset + match.indices![1]![0]));
};

const ENTITY = /^\p{L}[\p{L}\p{M}’'&.,\d \t-]{1,159}(?=$|[\r\n|;:)"!?])/u;

// A dot between words can be part of a legal form, as in "Sp. z o.o."
// or "GmbH & Co. KG". Stop at a sentence break before another party.
const STOP = /(?<!\bSp)(?<!\bCo)\.(?=\s|$)/iu;
const DOTTED_SUFFIX = /(?:\b\p{L}\.\p{L}|\bSp\. [jkp])$/iu;
const companyAt = (input: string, start: number) => {
  const match = ENTITY.exec(input.slice(start, start + 161));
  if (!match) return;
  const text = match[0].split(STOP, 1)[0]!.trimEnd();
  if (!isAffiliation(text)) return;
  if (input[start + text.length] === "." && DOTTED_SUFFIX.test(text)) return text + ".";
  return text;
};

export const scanParties = (input: string, records: Records) => {
  for (const context of [EMPLOYMENT, BILLING]) {
    for (const match of input.matchAll(context)) {
      const start = match.index + match[0].length;
      const company = companyAt(input, start);
      if (!company) continue;
      if (context === EMPLOYMENT) employee(input, records, match.index);
      records.syntax.push({ start: match.index, end: start });
      const end = start + company.length;
      if (input[end] === ".") records.syntax.push({ start: end, end: end + 1 });
      records.fields.push(field("company", company, start));
    }
  }
};
