import type { Gold } from "../benchmark/corpus.ts";
import { reviewSelection } from "./review-budget.ts";

export const differences = (original: string, alternative: string) => {
  if (!original.length || original.length !== alternative.length)
    throw Error("Inconsistent original-document masks");
  let added = 0,
    removed = 0;
  for (let i = 0; i < original.length; i++) {
    if (original[i] === alternative[i]) continue;
    if (original[i] === "0") added++;
    else removed++;
  }
  return { added, removed };
};

export type ReviewMasks = {
  original: string;
  decoded: string;
  other: string;
  suffix: string;
  confidence: number[];
};

// Only these inputs are available before review. No target locations,
// field count or document membership enter the priority calculation.
export const mixedScores = ({ original, decoded, other, suffix, confidence }: ReviewMasks) => {
  const stages = differences(original, decoded);
  const peer = differences(original, other);
  const probe = differences(original, suffix);
  return {
    uniform: 0,
    emptyMask: Number(!original.includes("1")),
    noHit: Number(!confidence.length),
    confidence: confidence.length ? -Math.min(...confidence) : 1,
    stages: (stages.added + stages.removed) / original.length,
    rejected: stages.added,
    peerChanged: Number(other !== original),
    peerAdds: Number(peer.added > 0),
    peerFraction: peer.added / original.length,
    peerAdded: peer.added,
    peerRemoved: peer.removed,
    probeChanged: Number(suffix !== original),
    probeAdds: Number(probe.added > 0),
    probeFraction: probe.added / original.length,
    probeAdded: probe.added,
    probeRemoved: probe.removed,
  };
};

export const mixedReviewRow = (masks: ReviewMasks, gold: Gold[]) => {
  const scores = mixedScores(masks);
  const { original, other, suffix } = masks;
  const missed = gold.filter(({ start, end }) => !original.slice(start, end).includes("1"));
  const whole = missed.length > 0;
  const touches = (alternative: string) =>
    missed.some(({ start, end }) => alternative.slice(start, end).includes("1"));
  const covers = (alternative: string) =>
    missed.some(({ start, end }) => !alternative.slice(start, end).includes("0"));
  const errors = {
    whole,
    exposed: gold.some(({ start, end }) => original.slice(start, end).includes("0")),
    single: whole && gold.length === 1,
    multiple: whole && gold.length > 1,
    nonempty: whole && scores.emptyMask === 0,
    alarm: !gold.length && scores.emptyMask === 0,
    peerTouches: touches(other),
    peerCovers: covers(other),
    peerSame: whole && other === original,
    probeTouches: touches(suffix),
    probeCovers: covers(suffix),
    probeSame: whole && suffix === original,
  };
  return { scores, errors };
};

type Row = ReturnType<typeof mixedReviewRow>;
type Scored = { scores: Record<string, number>; errors: Record<string, boolean> };
const results = <R extends Scored>(rows: R[], weights?: number[]) => {
  const counts: Record<string, number> = {};
  for (const name of Object.keys(rows[0]!.errors)) {
    counts[name] = rows.reduce(
      (total, row, i) => total + (row.errors[name] ? (weights?.[i] ?? 1) : 0),
      0,
    );
  }
  return counts as Record<keyof R["errors"], number>;
};

export const reviewRankings = <R extends Scored>(rows: R[]) => {
  if (!rows.length) return [];
  const counts = results(rows);
  return [5, 10, 20].flatMap((percent) => {
    const budget = Math.max(1, Math.round((rows.length * percent) / 100));
    return Object.keys(rows[0]!.scores).map((policy) => {
      const priorities = rows.map((row) => row.scores[policy]!);
      const { weights, ...threshold } = reviewSelection(priorities, budget);
      return {
        policy,
        percent,
        documents: rows.length,
        budget,
        ...threshold,
        counts,
        selected: results(rows, weights),
      };
    });
  });
};

export const mixedReviewReport = (rows: Row[]) => ({
  all: reviewRankings(rows),
  nonempty: reviewRankings(rows.filter((row) => !row.scores.emptyMask)),
});
