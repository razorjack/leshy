import { isKnownPerson, isPersonalName } from "../../src/core/detect/names.ts";
import { sgrPattern } from "../../src/core/detect/terminalStyle.ts";
import type { Span } from "../../src/core/types.ts";

const paint = new RegExp("^" + sgrPattern);
const name =
  /^([\p{Lu}\p{Lt}\p{Lo}][\p{L}\p{M}’'-]{1,39})[ \t]{1,4}[\p{Lu}\p{Lt}\p{Lo}][\p{L}\p{M}’'-]{1,39}/u;
const close = new RegExp("^\x1b" + sgrPattern);
const connected = /[\p{L}\p{M}\p{N}_@]/u;
export const styledName = (input: string, span: Span) => {
  if (span.type !== "person" || span.detector !== "person" || input[span.start - 1] !== "\x1b")
    return;
  const open = paint.exec(span.text);
  if (!open) return;
  const start = span.start + open[0].length;
  const match = name.exec(input.slice(start, start + 90));
  if (!match || start + match[1]!.length !== span.end) return;
  const end = start + match[0].length;
  const trailing = close.exec(input.slice(end, end + 72));
  if (
    !trailing ||
    connected.test(input[span.start - 2] ?? "") ||
    connected.test(input[end + trailing[0].length] ?? "")
  )
    return;
  return { ...span, start, end, text: match[0] };
};
export const recoverStyle = (input: string, spans: Span[], mode: "any" | "personal" | "known") => {
  const extra: Span[] = [];
  for (const span of spans) {
    const proposal = styledName(input, span);
    if (!proposal) continue;
    if (mode === "personal" && !isPersonalName(proposal.text)) continue;
    if (mode === "known" && !isKnownPerson(proposal.text)) continue;
    extra.push(proposal);
  }
  return spans.concat(extra);
};
