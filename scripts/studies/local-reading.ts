import type { Span } from "../../src/core/types.ts";
import type { Inference } from "../benchmark/v1/inference.ts";
import { modelView } from "./style-projection.ts";
import { supplement, type Reading } from "./reading.ts";

// A bounded local reading is practical even in longer logs. Include
// scripts without case. Never cut the line or infer on a partial token.
const pair =
  /(?<![\p{L}\p{M}\p{N}_])(?:[\p{Lu}\p{Lt}\p{Lo}][\p{L}\p{M}’'-]{0,40})[ \t]+[\p{Lu}\p{Lt}\p{Lo}][\p{L}\p{M}’'-]{0,40}(?![\p{L}\p{M}\p{N}_])/u;

export const linesForReading = (visible: string) => {
  const lines = [];
  for (const match of visible.matchAll(/[^\r\n]+/g)) {
    if (match[0].length > 384 || !pair.test(match[0])) continue;
    lines.push({ text: match[0], start: match.index });
    if (lines.length === 8) break;
  }
  return lines;
};

export const localSpans = async (visible: string, predict: Inference) => {
  const spans: Span[] = [];
  for (const line of linesForReading(visible)) {
    for (const span of await predict(line.text)) {
      spans.push({ ...span, start: span.start + line.start, end: span.end + line.start });
    }
  }
  return spans;
};

export const localReading =
  (
    infer: Inference,
    policy: Reading,
    extra?: (input: string, primary: Span[], local: Span[]) => Span[],
    collect = localSpans,
  ): Inference =>
  async (input) => {
    const raw = await infer(input);
    const view = modelView(input);
    if (view.text === input && !/[\r\n]/.test(input)) return raw;
    const local = await collect(view.text, infer);
    const primary = supplement(input, raw, local, policy);
    return extra ? extra(input, primary, local) : primary;
  };
