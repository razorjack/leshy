import type { Span } from "../types.ts";
import { isExplicitCompany } from "./companies.ts";

const FIELD = /^([^,"'|:;(){}=<>#\r\n]+?)(?=[ \t]*(?:[|,;\r\n]|$)|[ \t]+(?:#|[\w.-]+[ \t]*=))/u;

// Only a field with a recognizable legal form supplies the full spelling.
// Extending a bare value to the line end also consumes status messages.
export const bareCompanies = (input: string, fields: Span[]) => {
  const names = new Map<string, Span>();
  for (const span of fields) {
    if (span.detector !== "org" || span.source !== "key-context" || span.validated) continue;
    if (!/=[ \t]*$/.test(input.slice(Math.max(0, span.start - 16), span.start))) continue;
    const line = input.slice(span.start, span.start + 192);
    const text = line.match(FIELD)?.[1]?.trimEnd();
    if (!text || text.length <= span.text.length || !isExplicitCompany(text)) continue;
    names.set(text, { ...span, text, end: span.start + text.length });
  }
  return [...names.values()];
};

const inside = (part: Span, end: number) =>
  part.start < end &&
  part.end <= end &&
  !part.validated &&
  part.source === "semantic" &&
  (part.type === "person" || part.type === "address" || part.type === "org");

// Complete only an existing organization match. Keep the original short
// word available to repeat detection until every occurrence is resolved.
export const completeCompanies = (spans: Span[], proposals: Span[]) => {
  if (!proposals.length) return spans;
  const starts = new Map(proposals.map((span) => [span.start, span]));
  const result: Span[] = [];
  for (let i = 0; i < spans.length; i++) {
    const current = spans[i]!;
    const full = starts.get(current.start);
    if (
      !full ||
      current.type !== "org" ||
      current.end >= full.end ||
      current.validated ||
      current.source === "structural"
    ) {
      result.push(current);
      continue;
    }
    let next = i + 1;
    while (next < spans.length && inside(spans[next]!, full.end)) next++;
    if (full.end > (spans[next]?.start ?? Infinity)) result.push(current);
    else {
      result.push(full);
      i = next - 1;
    }
  }
  return result;
};
