import { hasLegalForm, isAffiliation } from "../companies.ts";
import { field } from "../keyContext.ts";
import { isTechnicalLabel } from "../names.ts";
import { isOperationalLabel } from "../operational.ts";
import type { Records } from "./types.ts";

// Keep a handoff phrase separate from its recipient. Require the end of
// the field or sentence so a following clause cannot become a surname.
const ASSIGNMENT =
  /(?<![\p{L}\d_])(?:(?:(?:re)?assigned to|delegated to|(?:case|call|ticket|chat|issue) (?:was )?(?:transferred|forwarded|escalated) to|(?:neu )?zugewiesen an|przypisano do)(?:[ \t]*:[ \t]*|[ \t]+)|on[-_]call[ \t]*[=:][ \t]*)/giu;
const RECIPIENT =
  /^(["']?)(\p{L}[\p{L}\p{M}'’-]{0,40}(?:[ \t]+\p{L}[\p{L}\p{M}'’-]{0,40}){1,3}?)\1(?=[ \t]*(?:$|[\r\n,;|[(<]|\b(?:by|during|for|before|after|from|via|until|with)[ \t]|[.!?](?:\s|$)))/diu;
const NON_PERSON =
  /^(?:the|all|any|need|please|will be|must|user|yourself|this|that|my|our|your|another|next|new|each|some|no|default|current|same|different|existing|other|multiple)[ \t]|[ \t]and[ \t]|\b(?:queue|sprint|environment|project|rotation|cluster|host|pool|users?|server|account|teams?|region|workflows?|automatically|today|yesterday|tomorrow)$/i;

const AFFILIATION = /^[ \t]+(?:\[([^\]\r\n]{3,160})\]|\(([^)\r\n]{3,160})\))/du;
const MAIL_DESTINATION =
  /<[^<>\s@]+@[^<>\s@]+>[ \t]*(?:→|->|⇒)[ \t]*(["'])([^\r\n"]{3,160}?)\1(?=[ \t]*(?:$|[\r\n,;]))/dgu;

const affiliatedCompany = (input: string, records: Records, offset: number) => {
  const match = AFFILIATION.exec(input.slice(offset, offset + 180));
  if (!match) return;
  const index = match[1] ? 1 : 2;
  const text = match[index]!;
  if (isAffiliation(text))
    records.fields.push(field("company", text, offset + match.indices![index]![0]));
};

export const scanAssignments = (input: string, records: Records) => {
  for (const target of input.matchAll(MAIL_DESTINATION)) {
    const text = target[2]!;
    if (isAffiliation(text)) records.fields.push(field("company", text, target.indices![2]![0]));
  }
  for (const match of input.matchAll(ASSIGNMENT)) {
    const offset = match.index + match[0].length;
    const recipient = RECIPIENT.exec(input.slice(offset, offset + 240));
    if (!recipient) continue;
    const start = offset + recipient.indices![2]![0];
    const text = recipient[2]!;
    const end = start + text.length;
    if (isOperationalLabel(text)) {
      records.syntax.push({ start: match.index, end });
      continue;
    }
    const company = hasLegalForm(text);
    if (!company && (isTechnicalLabel(text) || NON_PERSON.test(text))) continue;
    records.syntax.push({ start: match.index, end: start });
    records.fields.push(field(company ? "company" : "full_name", text, start));
    if (!company) affiliatedCompany(input, records, offset + recipient[0].length);
  }
};
