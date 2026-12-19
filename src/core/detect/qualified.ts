import type { Range } from "./ranges.ts";

// "name::Smith" can still be an identifier. A call needs a method,
// a named argument or an enclosing statement. Exclude its arguments.
const CALL =
  /(?<![\w:.])((?:[A-Za-z_]\w{0,63}::){1,6}[A-Za-z_]\w{0,63}(\.[a-z_]\w{0,63}[!?]?)?)\(([^\r\n()]{0,512})\)/g;
const JOB =
  /\b(?:Enqueued|Performing|Performed) ((?:[A-Z]\w{0,63}::){1,6}[A-Z]\w{0,63}Job)(?= \(Job ID: )/dg;
const CAST =
  /(?<![\w:.])(?:[a-z_]\w{0,63}\.){0,2}[a-z_]\w{0,63}::(?:text|var(?:char|bit)|char|numeric|decimal|(?:big|small)?int(?:eger)?|int[248]|float[48]|bool(?:ean)?|date|timestamp(?:tz)?|uuid|jsonb?|bytea)(?=$|[\s,();=<>[\]])/gi;

export type QualifiedRange = Range & { kind: "call" | "job" | "cast" };

export const qualifiedRanges = (input: string): QualifiedRange[] => {
  const ranges: QualifiedRange[] = [];
  if (!input.includes("::")) return ranges;
  for (const match of input.matchAll(CALL)) {
    if (!match[2] && !/^\s*\w+[ \t]*:(?!:)/.test(match[3]!)) {
      const prefix = input.slice(Math.max(0, match.index - 96), match.index);
      if (!/\b(?:return|(?:let|auto|const|var) +\w+ *=) +$/.test(prefix)) continue;
    }
    ranges.push({ start: match.index, end: match.index + match[1]!.length, kind: "call" });
  }
  for (const match of input.matchAll(JOB)) {
    const [start, end] = match.indices![1]!;
    ranges.push({ start, end, kind: "job" });
  }
  for (const match of input.matchAll(CAST)) {
    const before = input.slice(Math.max(0, match.index - 384), match.index);
    if (/\b(?:select|where|returning|order by|group by|having)\b[^;'"\\]*$/i.test(before))
      ranges.push({ start: match.index, end: match.index + match[0].length, kind: "cast" });
  }
  return ranges;
};
