import type { ScrubResult } from "../../src/core/types.ts";
import type { ControlledCase } from "./coverage-delta.ts";

const totals = () => ({
  documents: 0,
  clean: 0,
  alarms: 0,
  unsafe: 0,
  changedStyles: 0,
  visibleExcess: 0,
});

// Compare the complete ordered sequence, independently of the engine.
// A replacement can span a reset and still emit the same reset.
const styles = new RegExp("\x1b" + String.raw`\[[\d;]*m`, "g");
const commands = (text: string) => text.match(styles)?.join("") ?? "";

export const styleSequences = (input: string) => input.matchAll(styles);

export const terminalReport = () => {
  const groups: Record<string, ReturnType<typeof totals>> = {};
  const record = (row: ControlledCase, out: ScrubResult, unsafe: boolean) => {
    const group = (groups[row.format] ??= totals());
    group.documents++;
    if (!row.gold.length) {
      group.clean++;
      if (out.replacements.length) group.alarms++;
    }
    if (unsafe) group.unsafe++;
    if (commands(row.input) !== commands(out.output)) group.changedStyles++;
    const mask = new Uint8Array(row.input.length);
    for (const { sourceStart, sourceEnd } of out.replacements) mask.fill(1, sourceStart, sourceEnd);
    for (const { start, end } of row.gold) mask.fill(0, start, end);
    for (const match of styleSequences(row.input))
      mask.fill(0, match.index, match.index + match[0].length);
    group.visibleExcess += mask.reduce((sum, n) => sum + n, 0);
  };
  return { record, summary: () => groups };
};
