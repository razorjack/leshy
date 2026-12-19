import type { Gold } from "../benchmark/corpus.ts";
import { differences } from "./mixed-review.ts";

export const addedLines = ['\nnotify="qa17@lab.invalid"', '\nnotify="qa17-lab-invalid"'] as const;

export type AppendMasks = { original: string; decoded: string; other: string };

export const fixedPrefix = (base: AppendMasks, extended: AppendMasks): AppendMasks => {
  const size = base.original.length;
  if (extended.original.length <= size) throw Error("Missing appended line");
  return {
    original: base.original + extended.original.slice(size),
    decoded: base.decoded + extended.decoded.slice(size),
    other: base.other + extended.other.slice(size),
  };
};

const missed = (mask: string, gold: Gold[]) =>
  gold.filter(({ start, end }) => !mask.slice(start, end).includes("1"));

export const appendRow = (base: string, masks: AppendMasks, gold: Gold[]) => {
  const { original, other, decoded } = masks;
  if (!base || original.length < base.length || gold.some((mark) => mark.end > base.length))
    throw Error("Invalid original extent");
  const stages = differences(original, decoded);
  const peer = differences(original, other);
  const targets = missed(original, gold);
  const touches = (mask: string) =>
    targets.some(({ start, end }) => mask.slice(start, end).includes("1"));
  const wasMissed = missed(base, gold).length > 0;
  const whole = targets.length > 0;
  const tail = original.slice(base.length);
  const value = tail.slice(addedLines[0].indexOf('"') + 1, -1);
  return {
    scores: {
      uniform: 0,
      emptyMask: Number(!original.includes("1")),
      stages: (stages.added + stages.removed) / original.length,
      peerAdded: peer.added,
    },
    errors: {
      whole,
      newWhole: whole && !wasMissed,
      resolvedWhole: !whole && wasMissed,
      changed: original.slice(0, base.length) !== base,
      stageTouches: touches(decoded),
      peerTouches: touches(other),
      empty: !original.includes("1"),
      tailTouched: tail.includes("1"),
      valueCovered: value.length > 0 && !value.includes("0"),
    },
  };
};
