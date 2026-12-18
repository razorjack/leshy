import { hasLegalForm, isAffiliation } from "../companies.ts";
import { field } from "../keyContext.ts";
import { isKnownPerson, isTechnicalLabel } from "../names.ts";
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

// An actor in an audit log can be a named service. Require the complete
// description so "Payment Worker Ltd." remains a company.
const ATTRIBUTION =
  /(?<![\p{L}\d_])(?:(?:processed|handled|executed|submitted|reviewed|approved|created|updated|closed|rejected) by|(?:erfasst|verarbeitet|bearbeitet) von|obsługuje|(?:obsłużone|przetworzone) przez)[ \t]+/giu;
const PROCESS =
  /^(?:archive|backup|batch|build|cache|cloud|data|deployment|download|email|event|export|file|import|local|mail|message|network|notification|offline|online|payment|pipeline|queue|relay|remote|request|routing|search|storage|sync|task|upload|web) (?:agent|bot|client|consumer|daemon|dispatcher|engine|handler|hook|job|listener|loader|manager|monitor|pipeline|process|processor|publisher|queue|relay|router|runner|scheduler|server|service|stage|task|worker)$/i;

// A role noun alone is enough to withhold a field hint, but not to
// discard a model prediction. "Runner" can be a surname.
const SYSTEM_ROLE =
  /\b(?:aggregator|app|application|automation|bot|client|collector|console|controller|daemon|dispatcher|engine|gateway|handler|hook|integration|listener|loader|monitor|pipeline|platform|portal|process|processor|proxy|relay|robot|router|runner|scheduler|script|service|shipper|system|tool|trigger|utility|worker)$/i;
const EVENT_HEADER = /^(?:\[?(?:TRACE|DEBUG|INFO|NOTICE|WARN|ERROR|FATAL)\]?|\d\d:\d\d:\d\d)\s/;
const recordedActor = (input: string, start: number, end: number) => {
  const before = input.slice(Math.max(0, start - 200), start);
  const line = before.slice(before.lastIndexOf("\n") + 1);
  return EVENT_HEADER.test(line) && /^[ \t]*(?:$|[|;\r\n])/.test(input.slice(end, end + 32));
};

const scanProcessors = (input: string, records: Records) => {
  for (const match of input.matchAll(ATTRIBUTION)) {
    const offset = match.index + match[0].length;
    const recipient = RECIPIENT.exec(input.slice(offset, offset + 240));
    if (!recipient) continue;
    const text = recipient[2]!;
    if (isOperationalLabel(text) || PROCESS.test(text)) {
      records.syntax.push({ start: match.index, end: offset + recipient[0].length });
      continue;
    }
    // "Created by copying files" also fits this grammar. In free prose
    // require additional evidence for an unquoted name.
    const business = hasLegalForm(text);
    if (!business && (NON_PERSON.test(text) || isTechnicalLabel(text))) continue;
    if (!business && !isKnownPerson(text)) {
      if (SYSTEM_ROLE.test(text)) continue;
      if (!recipient[1] && !recordedActor(input, match.index, offset + recipient[0].length))
        continue;
    }
    const start = offset + recipient.indices![2]![0];
    records.syntax.push({ start: match.index, end: start });
    records.fields.push(field(business ? "company" : "full_name", text, start));
  }
};

const AFFILIATION = /^[ \t]+(?:\[([^\]\r\n]{3,160})\]|\(([^)\r\n]{3,160})\))/du;
const CONTACT =
  /(?<![\p{L}\d_])(?:contact|reach|notify|call|message|speak (?:to|with)|get in touch with|kontaktiere(?:n Sie)?|kontakt z|skontaktuj się z)[ \t]+/giu;
const MAIL_DESTINATION =
  /<[^<>\s@]+@[^<>\s@]+>[ \t]*(?:→|->|⇒)[ \t]*(["'])([^\r\n"]{3,160}?)\1(?=[ \t]*(?:$|[\r\n,;]))/dgu;

const affiliatedCompany = (input: string, records: Records, offset: number) => {
  const match = AFFILIATION.exec(input.slice(offset, offset + 180));
  if (!match) return false;
  const index = match[1] ? 1 : 2;
  const text = match[index]!;
  if (!isAffiliation(text)) return false;
  const start = offset + match.indices![index]![0];
  const end = start + text.length;
  records.syntax.push({ start: start - 1, end: start }, { start: end, end: end + 1 });
  records.fields.push(field("company", text, start));
  return true;
};

// "Reach the server (timeout)" is also a contact-shaped phrase.
// Require independent evidence for the bracketed organization.
const scanContactRequests = (input: string, records: Records) => {
  for (const match of input.matchAll(CONTACT)) {
    const offset = match.index + match[0].length;
    const recipient = RECIPIENT.exec(input.slice(offset, offset + 240));
    if (!recipient || !affiliatedCompany(input, records, offset + recipient[0].length)) continue;
    const text = recipient[2]!;
    if (NON_PERSON.test(text) || isTechnicalLabel(text)) continue;
    const start = offset + recipient.indices![2]![0];
    records.syntax.push({ start: match.index, end: start });
    records.fields.push(field("full_name", text, start));
  }
};

export const scanAssignments = (input: string, records: Records) => {
  scanProcessors(input, records);
  scanContactRequests(input, records);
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
