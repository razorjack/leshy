import { sgrPattern } from "../../src/core/detect/terminalStyle.ts";
import type { Span } from "../../src/core/types.ts";

// Study the model's view independently of scanning, resolution and output.
// Keep SGR outside the replacement unless it interrupts a value.
export const modelView = (source: string) => {
  const raw: number[] = [];
  let text = "";
  let previous = 0;
  const copy = (end: number) => {
    text += source.slice(previous, end);
    for (let i = previous; i < end; i++) raw.push(i);
  };
  for (const match of source.matchAll(new RegExp("\\x1b" + sgrPattern, "g"))) {
    copy(match.index);
    previous = match.index + match[0].length;
  }
  copy(source.length);
  const project = (span: Span) => {
    const start = raw[span.start],
      last = raw[span.end - 1];
    if (start === undefined || last === undefined || span.text !== text.slice(span.start, span.end))
      throw Error("Invalid visible span");
    const end = last + 1;
    return { ...span, start, end, text: source.slice(start, end) };
  };
  return { text, project };
};
