import { isExplicitCompany } from "../companies.ts";
import { field } from "../keyContext.ts";
import { isTableCaption } from "../operational.ts";
import type { Records } from "./types.ts";

const ROLE =
  /(?:^|[\s{,])["']?role["']?[ \t]*[:=][ \t]*["']?(?:button|menuitem|tab|checkbox|radio|switch)["']?(?:[ \t]*,[ \t]*|[ \t]+)["']?name["']?[ \t]*[:=][ \t]*$/i;
const QUERY =
  /\b(?:get|find|query)(?:All)?ByRole\([ \t]*["'](?:button|menuitem|tab|checkbox|radio|switch)["'][ \t]*,[ \t]*\{[ \t]*name[ \t]*:[ \t]*$/i;
const SELECTOR = /\b(?:button|menuitem|tab|checkbox|radio|switch)\[[ \t]*name[ \t]*=[ \t]*$/i;
const SNAPSHOT = /(?:^|\n)[ \t]*(?:-[ \t]+)?(?:button|menuitem|tab|checkbox|radio|switch)[ \t]+$/i;
const LABEL =
  /(?:(?:^|[\s(<,])(?:aria-label|placeholder|button|menu|caption|option)|\b(?:MenuItem|Button|Option)\([ \t]*label)[ \t]*[:=][ \t]*$/i;
const ACTION =
  /^(?:(?:sign|log) (?:in|out)|print preview|control panel|zoom (?:in|out)|page setup|(?:reset|retry) connection)$/i;
const QUOTED = /(["'])([\p{L}\p{M}][\p{L}\p{M} &.-]{1,159})\1/dgu;
const LINE =
  /^[ \t]*(button|menu|menuitem|option|caption):[ \t]*([\p{L}\p{M}][\p{L}\p{M} &.-]{1,159})$/dgimu;
const TEXT =
  /<(button|menuitem|option|menu)(?:[ \t][^<>\r\n]{0,192})?>([\p{L}\p{M}][\p{L}\p{M} &.-]{1,159})<\/\1>/dgiu;

const register = (records: Records, match: RegExpExecArray) => {
  const value = match[2]!.trimEnd();
  const start = match.indices![2]![0];
  if (isExplicitCompany(value)) records.fields.push(field("company", value, start));
  else if (isTableCaption("button", value) || ACTION.test(value.replace(/ +/g, " ")))
    records.captions.push({ start, end: start + value.length });
};

// A widget's accessible name may itself be personal. Only a complete
// technical caption can be filtered, after resolving other mentions.
export const scanWidgets = (input: string, records: Records) => {
  if (
    !/\b(?:button|menuitem|option|menu|caption|aria-label|placeholder|tab|checkbox|radio|switch)\b/i.test(
      input,
    )
  )
    return;
  const count = records.captions.length;
  for (const match of input.matchAll(QUOTED)) {
    const prefix = input.slice(Math.max(0, match.index - 120), match.index);
    if ([ROLE, QUERY, SELECTOR, SNAPSHOT, LABEL].some((pattern) => pattern.test(prefix)))
      register(records, match);
  }
  for (const pattern of [LINE, TEXT])
    for (const match of input.matchAll(pattern)) register(records, match);
  if (records.captions.length > count) records.captions.sort((a, b) => a.start - b.start);
};
