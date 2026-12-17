import type { Span } from "../../types.ts";

/** The first group of every match, for values the text around them identifies. */
export const captures = (
  input: string,
  patterns: RegExp[],
): Array<Pick<Span, "start" | "end" | "text">> =>
  patterns.flatMap((pattern) =>
    Array.from(input.matchAll(pattern), (match) => {
      const [start, end] = match.indices![1]!;
      return { start, end, text: match[1]! };
    }),
  );
