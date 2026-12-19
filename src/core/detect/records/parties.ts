import { hasLegalForm, isExplicitCompany, isAffiliation, isCompoundCompany } from "../companies.ts";
import { field } from "../keyContext.ts";
import { isPersonalName } from "../names.ts";
import { isInterfaceLabel } from "../operational.ts";
import type { Records } from "./types.ts";

const BILLING =
  /(?<![\p{L}\d_])(?:bill(?:ed)? to|invoiced to|invoice (?:for|to)|issued to|payment (?:from|to)|rechnung (?:an|für)|faktura dla|wystawiono dla)(?:[ \t]*:[ \t]*|[ \t]+)/giu;
const EMPLOYMENT =
  /(?<![\p{L}\d_])(?:works (?:at|for)|is employed by|arbeitet (?:bei|für)|ist angestellt bei|pracuje (?:w|dla))[ \t]+/giu;
const DISPUTE =
  /(?<![\p{L}\d_])(?:(?:filed|raised|opened) (?:a )?(?:dispute|claim|complaint) (?:with|against)|(?:reports|reported) (?:a )?problem with|meldet ein Problem mit|zgłasza problem z)[ \t]+/giu;
const MESSAGE =
  /(?<![\p{L}\d_])(?:sent (?:an? )?(?:e-?mail|message|reply|request) to|(?:wrote|replied) to|schreibt an|antwortet an|wysyła wiadomość do|pisze do)[ \t]+(?=<?[^\s<>@]+@[^\s<>@]+\.)/giu;
const SUBJECT = /(?:^|[\r\n|>\]":])[ \t]*([\p{L}\p{M}'’ -]{3,110}?)[ \t]+$/du;
const ARTICLE = /^(?:a|an|the|this|that|my|our|your|every|each|new|all|no|it|we|any) /i;

const addSubject = (input: string, records: Records, end: number) => {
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

// Labels and service names can legitimately contain a comparison or
// team name. Require a legal form, a partnership list or a family firm.
const LISTED =
  /(?:^[ \t]*(?:[-*•↳└]|->)[ \t]+|(?<![\p{L}\d_.-])(?:label|provider|service|peer\.service|display_name|account|client|customer)[ \t]*[:=][ \t]*)(\p{Lu}[\p{L}\p{M}’'&.,\d \t-]{1,159}?)(?=[ \t]*(?:$|[;|]))/dgimu;
const FAMILY = / (?:and|&) (?:Sons|Daughters|Partners|Associates)$/u;

const listedCompanies = (input: string, records: Records) => {
  for (const match of input.matchAll(LISTED)) {
    const text = match[1]!;
    if (!/^\p{Lu}/u.test(text)) continue;
    if (!hasLegalForm(text) && !(text.includes(", ") || FAMILY.test(text))) continue;
    if (!isAffiliation(text)) continue;
    records.fields.push(field("company", text, match.indices![1]![0]));
  }
};

// The header of a delimited table may contain no known field. Require
// matching separators so a comparison cannot introduce a column.
const COLUMN = /([;|\t]) *(\p{L}[\p{L}\p{M}’'&.\d -]{1,159})(?=\1)/dgu;
// Include the prefix in syntax. Otherwise a weak prediction containing
// it can merge into the company and take the patch marker with it.
const MESSAGE_VALUE =
  /^(?:[+-]|(?:\[\d\d:\d\d(?::\d\d)?\] Bot|Subject|[\w.]{0,60}(?:Error|Exception|Failure)):)[ \t]+(\p{L}[\p{L}\p{M}’'&.\d -]{1,159})(?=$|[;|])/dgmu;

// A parenthetical qualifier can name a company even when the
// preceding assignee is a service. Require the complete legal form.
const PARENTHETICAL = /\((\p{L}[\p{L}\p{M}’'&.\d \t-]{1,159})\)/dgu;

const explicitCompanies = (input: string, records: Records) => {
  for (const match of input.matchAll(COLUMN)) {
    const text = match[2]!.trimEnd();
    if (isExplicitCompany(text)) records.fields.push(field("company", text, match.indices![2]![0]));
  }
  for (const match of input.matchAll(PARENTHETICAL)) {
    const text = match[1]!.trimEnd();
    if (!isExplicitCompany(text)) continue;
    const [start, end] = match.indices![1]!;
    records.fields.push(field("company", text, start));
    records.syntax.push({ start: start - 1, end: start }, { start: end, end: end + 1 });
  }
  for (const match of input.matchAll(MESSAGE_VALUE)) {
    const text = match[1]!.trimEnd();
    if (!isExplicitCompany(text)) continue;
    const start = match.indices![1]![0];
    records.syntax.push({ start: match.index, end: start });
    records.fields.push(field("company", text, start));
  }
};

export const scanParties = (input: string, records: Records) => {
  listedCompanies(input, records);
  explicitCompanies(input, records);
  for (const match of input.matchAll(MESSAGE)) {
    addSubject(input, records, match.index);
    records.syntax.push({ start: match.index, end: match.index + match[0].length });
  }
  for (const context of [EMPLOYMENT, BILLING, DISPUTE]) {
    for (const match of input.matchAll(context)) {
      const start = match.index + match[0].length;
      const company = companyAt(input, start);
      if (!company) continue;
      // A problem report can name a feature like "High-Contrast".
      if (context === DISPUTE && isCompoundCompany(company)) continue;
      if (context !== BILLING) addSubject(input, records, match.index);
      records.syntax.push({ start: match.index, end: start });
      const end = start + company.length;
      if (input[end] === ".") records.syntax.push({ start: end, end: end + 1 });
      records.fields.push(field("company", company, start));
    }
  }
};
