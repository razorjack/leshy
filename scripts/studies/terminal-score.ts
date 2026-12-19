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

// A color change splits one marked value into two annotations in the
// suffix sweep. Keep substring collisions separate from source coverage.
export const splitValueReport = () => {
  const matchLengths: Record<number, number> = {};
  let documents = 0,
    reassembled = 0,
    absentAfterStripping = 0;
  const record = (row: ControlledCase, out: ScrubResult, unsafe: boolean) => {
    if (row.format !== "insideValue") return;
    if (row.gold.length !== 2) throw new Error("Expected one split value");
    documents++;
    const plain = out.output.replace(styles, "");
    const parts = row.gold.map((mark) => row.input.slice(mark.start, mark.end));
    if (plain.includes(parts.join(""))) reassembled++;
    if (!unsafe) return;
    const matches = parts.filter((part) => out.output.includes(part));
    if (!matches.length) return;
    const length = Math.max(...matches.map((part) => part.length));
    matchLengths[length] = (matchLengths[length] ?? 0) + 1;
    if (matches.every((part) => !plain.includes(part))) absentAfterStripping++;
  };
  return {
    record,
    summary: () => ({ documents, reassembled, absentAfterStripping, matchLengths }),
  };
};
