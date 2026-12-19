import { suffixes } from "./matched-context.ts";

export const reviewScores = (raw: string, output: string, scores: number[], probes: string[]) => {
  if (
    !output.length ||
    raw.length !== output.length ||
    probes.length !== suffixes.length ||
    probes.some((p) => p.length !== output.length)
  )
    throw Error("Inconsistent review masks");
  let disagreement = 0;
  for (let i = 0; i < output.length; i++) if (output[i] !== raw[i]) disagreement++;
  const changed = probes.map((probe) => Number(probe !== output));
  const added = probes.filter((probe) => {
    for (let i = 0; i < output.length; i++) if (output[i] === "0" && probe[i] === "1") return true;
    return false;
  });
  const confidence = scores.length ? -Math.min(...scores) : undefined;
  return {
    uniform: 0,
    noHit: Number(!scores.length),
    confidenceEmptyFirst: confidence ?? 1,
    confidenceEmptyLast: confidence ?? -2,
    emptyMask: Number(!output.includes("1")),
    stages: disagreement / output.length,
    one: changed[0]!,
    four: [0, 13, 18, 31].reduce((n, index) => n + changed[index]!, 0),
    all: changed.reduce((a, b) => a + b, 0),
    added: added.length,
  };
};

export const reviewSelection = (scores: number[], budget: number) => {
  if (
    !Number.isInteger(budget) ||
    budget < 1 ||
    budget > scores.length ||
    !scores.every(Number.isFinite)
  )
    throw Error("Invalid score or review budget");
  const cutoff = scores.slice().sort((a, b) => b - a)[budget - 1]!;
  const tied = scores.filter((value) => value === cutoff).length;
  const places = budget - scores.filter((value) => value > cutoff).length;
  const weights = scores.map((value) => {
    if (value === cutoff) return places / tied;
    return Number(value > cutoff);
  });
  return { cutoff, tied, places, weights };
};

type Scores = ReturnType<typeof reviewScores>;
export type ReviewRow = { scores: Scores; layout: string; targetMask: string; technical: boolean };

const errors = (row: ReviewRow) => {
  const whole = !row.technical && !row.targetMask.includes("1");
  const exposed = !row.technical && row.targetMask.includes("0");
  const damaged = row.technical && row.targetMask.includes("1");
  return { whole, exposed, damaged, either: exposed || damaged, noHit: Boolean(row.scores.noHit) };
};

const policies = (rows: ReviewRow[], budget: number) => {
  const keys = Object.keys(rows[0]!.scores) as (keyof Scores)[];
  return keys.map((policy) => {
    const { weights, ...threshold } = reviewSelection(
      rows.map((row) => row.scores[policy]),
      budget,
    );
    const counts = { whole: 0, exposed: 0, damaged: 0, either: 0, noHit: 0 };
    const selected = { ...counts };
    for (const [index, row] of rows.entries()) {
      const outcome = errors(row);
      for (const name of Object.keys(outcome) as (keyof typeof outcome)[]) {
        if (!outcome[name]) continue;
        counts[name]++;
        selected[name] += weights[index]!;
      }
    }
    return {
      policy,
      documents: rows.length,
      budget,
      ...threshold,
      counts,
      selected,
      unreviewedWhole: counts.whole - selected.whole,
    };
  });
};

export const reviewReport = (rows: ReviewRow[]) => {
  const layouts = new Set(rows.map((row) => row.layout));
  if (rows.length !== 1536 || layouts.size !== 16) throw Error("Expected sixteen complete layouts");
  const all = [77, 154, 307].flatMap((budget) => policies(rows, budget));
  const omit = Array.from(layouts, (layout) => {
    const subset = rows.filter((row) => row.layout !== layout);
    if (subset.length !== 1440) throw Error("Unbalanced layouts");
    return [layout, policies(subset, 144)] as const;
  });
  return { all, omitted: Object.fromEntries(omit) };
};

// Integer weights preserve the exact review fraction and let the existing
// tie calculation handle cutoffs inside a group of identical scores.
export const reviewMixtures = (rows: ReviewRow[]) => {
  if (rows.length !== 1536 || rows.filter((row) => row.technical).length !== 384)
    throw Error("Unexpected review class balance");
  return [3, 9, 27].flatMap((technicalWeight) => {
    const weighted = rows.flatMap((row) =>
      row.technical ? Array<ReviewRow>(technicalWeight).fill(row) : [row],
    );
    return policies(weighted, (weighted.length * 154) / rows.length).map((result) => ({
      technicalWeight,
      ...result,
    }));
  });
};
