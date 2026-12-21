import type { Inference } from "../benchmark/v1/inference.ts";
import type { Span } from "../../src/core/types.ts";
import { linesForReading } from "./local-reading.ts";

const bounds = (input: string, start: number, end: number) => {
  const prior = input.slice(Math.max(0, start - 387), start);
  const next = input.slice(end, end + 387);
  // Whole adjacent lines only. A blank line ends the local context.
  const before = /(?:^|[\r\n])([^\r\n]{1,384}(?:\r\n|\r|\n))$/u.exec(prior)?.[1] ?? "";
  const after = /^((?:\r\n|\r|\n)[^\r\n]{1,384})(?:[\r\n]|$)/u.exec(next)?.[1] ?? "";
  return { left: start - before.length, right: end + after.length };
};

export const nearbySpans = async (input: string, infer: Inference) => {
  const spans: Span[] = [];
  for (const { text, start } of linesForReading(input)) {
    const end = start + text.length;
    const { left, right } = bounds(input, start, end);
    for (const span of await infer(input.slice(left, right))) {
      if (span.start + left < start || span.end + left > end) continue;
      spans.push({ ...span, start: span.start + left, end: span.end + left });
    }
  }
  return spans;
};
