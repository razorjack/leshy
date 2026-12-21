import { WordSplitter } from "../../src/core/detect/semantic/gliner/processor.ts";
import { condense } from "../../src/core/detect/semantic/repeatedLines.ts";
import type { Span } from "../../src/core/types.ts";
import { crosses, sameHit } from "./crossing-policy.ts";

// Reconstruct the two interpretations of the same (start, width) slot.
// A score alone cannot identify a span in the presence of ties or repeats.
export const slotMap = (input: string, emits: (word: string) => boolean) => {
  const words = Array.from(new WordSplitter().split(input));
  if (words.length > 250 || condense(input).text !== input) return;
  const kept = words.filter(([word]) => emits(word));
  return (target: Span) => {
    const left = kept.findIndex(([, start]) => start === target.start);
    const right = kept.findIndex(([, , end]) => end === target.end);
    if (left < 0 || right < left) return;
    return {
      start: words[left]![1],
      end: words[right]![2],
      width: right - left + 1,
      shift: words.indexOf(kept[left]!) - left,
    };
  };
};

export const diagnostic = () => ({
  docs: 0,
  people: 0,
  exact: 0,
  mapped: 0,
  unchanged: 0,
  crossing: 0,
  disjoint: 0,
  other: 0,
  partial: 0,
  partialExact: 0,
  finalCross: 0,
  rawCross: 0,
  sameRaw: 0,
  slotVerified: 0,
  resolvedOnly: 0,
  noSlotCheck: 0,
  prefixLetters: 0,
  prefixSyntax: 0,
});
export const traceMention = (
  t: ReturnType<typeof diagnostic>,
  mark: { start: number; end: number },
  context: {
    original: Span[];
    aligned: Span[];
    old: Span[];
    slot: ReturnType<typeof slotMap>;
    partial: boolean;
    input: string;
  },
) => {
  const { original, aligned, old, slot, partial, input } = context;
  t.people++;
  if (partial) t.partial++;
  const target = aligned.find(
    (s) => s.type === "person" && s.start === mark.start && s.end === mark.end,
  );
  if (!target) return;
  t.exact++;
  const mapped = slot?.(target);
  const raw = original.find(
    (s) =>
      mapped &&
      s.start === mapped.start &&
      s.end === mapped.end &&
      s.detector === target.detector &&
      s.score === target.score,
  );
  if (raw) {
    t.mapped++;
    if (sameHit(raw, target)) t.unchanged++;
    else if (crosses(raw, target)) t.crossing++;
    else if (raw.end <= target.start) t.disjoint++;
    else t.other++;
  }
  if (!partial) return;
  t.partialExact++;
  const before = original.filter((s) => crosses(s, mark));
  if (before.length) t.rawCross++;
  const hit = old.find((s) => crosses(s, mark));
  if (!hit) return;
  t.finalCross++;
  if (!before.length) t.resolvedOnly++;
  if (before.some((s) => sameHit(s, hit))) t.sameRaw++;
  if (raw && sameHit(raw, hit)) t.slotVerified++;
  if (!slot) t.noSlotCheck++;
  if (/[\p{L}\p{N}]/u.test(input.slice(hit.start, mark.start))) t.prefixLetters++;
  else t.prefixSyntax++;
};
