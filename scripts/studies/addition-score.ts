import type { Case } from "../climb/data.ts";
import type { Prediction } from "../climb/evaluate.ts";
import { coverageDelta } from "./coverage-delta.ts";

type Mark = Case["gold"][number];
interface Result {
  output: string;
  unsafe: boolean;
  spans: { sourceStart: number; sourceEnd: number }[];
}

export const exactPrediction = ({ start, end, type }: Mark): Prediction | undefined => {
  if (type !== "org" && type !== "person" && type !== "address") return;
  return { start, end, type, detector: type, score: 1 };
};

const covered = (mark: Mark, spans: { start: number; end: number }[]) => {
  const bits = new Uint8Array(mark.end - mark.start);
  for (const { start, end } of spans) {
    if (start >= mark.end || end <= mark.start) continue;
    bits.fill(1, Math.max(0, start - mark.start), end - mark.start);
  }
  return bits;
};

export const relation = (mark: Mark, entries: Prediction[]) => {
  if (entries.some((p) => p.start === mark.start && p.end === mark.end && p.type === mark.type))
    return "exact";
  const bits = covered(mark, entries);
  if (!bits.includes(1)) return "disjoint";
  return bits.includes(0) ? "partial" : "covered";
};

const ranges = (result: Result) =>
  result.spans.map(({ sourceStart, sourceEnd }) => ({ start: sourceStart, end: sourceEnd }));

const compareMark = (input: string, mark: Mark, original: Uint8Array, next: Uint8Array) => {
  const loss = original.some((bit, i) => bit === 1 && !next[i]);
  let letter = false;
  if (loss) {
    const value = input.slice(mark.start, mark.end);
    for (const match of value.matchAll(/[\p{L}\p{N}]/gu)) {
      for (let i = match.index; i < match.index + match[0].length; i++) {
        if (original[i] && !next[i]) letter = true;
      }
    }
  }
  return {
    loss,
    letter,
    full: !next.includes(0),
    exposed: !original.includes(0) && !next.includes(1),
  };
};

const separateLine = (input: string, target: Mark, other: Mark) => {
  const left = Math.min(target.end, other.end);
  const right = Math.max(target.start, other.start);
  return right > left && /[\r\n]/.test(input.slice(left, right));
};

export const additionEffect = (row: Case, index: number, before: Result, after: Result) => {
  const delta = coverageDelta(row, before.spans, after.spans);
  const old = ranges(before),
    next = ranges(after);
  const target = row.gold[index]!;
  const changes = row.gold.map((mark, i) => ({
    ...compareMark(row.input, mark, covered(mark, old), covered(mark, next)),
    other: i !== index,
    remote: separateLine(row.input, target, mark),
  }));
  return {
    changed: before.output !== after.output,
    targetFull: changes[index]!.full,
    targetLoss: changes[index]!.loss,
    otherLoss: changes.some((c) => c.other && c.loss),
    otherLetter: changes.some((c) => c.other && c.letter),
    remoteLoss: changes.some((c) => c.remote && c.loss),
    remoteLetter: changes.some((c) => c.remote && c.letter),
    lostLetter: changes.some((c) => c.letter),
    exposed: changes.some((c) => c.exposed),
    gained: delta.gained > 0,
    lost: delta.lost > 0,
    damaged: delta.damaged > 0,
    lostUnits: delta.lost,
    gainedUnits: delta.gained,
    damagedUnits: delta.damaged,
    newUnsafe: !before.unsafe && after.unsafe,
    nowSafe: before.unsafe && !after.unsafe,
  };
};
