import type { Span } from "../../src/core/types.ts";

export const joinParts = (input: string, spans: Span[]) => {
  const joined: Span[] = [];
  for (const span of spans) {
    const last = joined.at(-1);
    if (last && span.type === last.type && /^\s*$/.test(input.slice(last.end, span.start))) {
      last.end = span.end;
      last.score = Math.min(last.score, span.score);
      last.text = input.slice(last.start, last.end);
    } else joined.push({ ...span });
  }
  return joined;
};
