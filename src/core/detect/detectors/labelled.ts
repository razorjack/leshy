import type { Span } from "../../types.ts";

type Hit = Pick<Span, "start" | "end" | "text">;

/**
 * Values introduced by a word instead of a field name: "born 3 Aug 1986",
 * "SSN 123456789". Both arguments are regex source, matched case-insensitively
 * for the label and exactly as written for the value.
 */
export const afterLabel = (input: string, label: string, value: string): Hit[] => {
  const labels = new RegExp(
    String.raw`(?:${label})(?: (?:number|no\.?|nr\.?|is))?[ \t]*[:#-]?[ \t]*`,
    "giu",
  );
  const values = new RegExp(value, "uy");
  const hits: Hit[] = [];
  for (const match of input.matchAll(labels)) {
    const start = match.index + match[0].length;
    values.lastIndex = start;
    const text = values.exec(input)?.[0];
    if (text) hits.push({ start, end: start + text.length, text });
  }
  return hits;
};

const DAY_FIRST = String.raw`\d{1,2}(?:st|nd|rd|th|er|º)?\.? (?:of |de )?\p{L}{3,12}\.?,? (?:de )?(?:19|20)\d{2}`;
const MONTH_FIRST = String.raw`\p{L}{3,12}\.? \d{1,2}(?:st|nd|rd|th)?,? (?:19|20)\d{2}`;
const NUMERIC = String.raw`(?:19|20)\d{2}[./-]\d{1,2}[./-]\d{1,2}|\d{1,2}[./-]\d{1,2}[./-](?:19|20)?\d{2}`;

/** Any common way to write a full date. */
export const DATE = `(?:${NUMERIC}|${DAY_FIRST}|${MONTH_FIRST})(?!\\d)`;
