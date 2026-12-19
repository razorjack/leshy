import { contextKeys, contextValues, suffixes, type ContextTarget } from "./matched-context.ts";

export interface Decision {
  model: string;
  pipeline: string;
  fixed: string;
  confidence?: number;
}

const comparisons = () => {
  const edges: { axis: string; left: number; right: number }[] = [];
  const columns = contextValues.length;
  for (let left = 0; left < suffixes.length; left++) {
    for (let right = left + 1; right < suffixes.length; right++) {
      const first = Math.floor(left / columns);
      const second = Math.floor(right / columns);
      const a = left % columns;
      const b = right % columns;
      if (a === b) {
        let axis = "keysAcross";
        if (second < contextKeys.length / 2) axis = "keysPersonal";
        if (first >= contextKeys.length / 2) axis = "keysNeutral";
        edges.push({ axis, left, right });
      } else if (first === second) {
        let axis = "valuesAcross";
        if (b < columns / 2) axis = "names";
        if (a >= columns / 2) axis = "commands";
        edges.push({ axis, left, right });
      }
    }
  }
  return edges;
};
const edges = comparisons();

type Rank = { error: boolean; score: number; agreement: number };

// Low confidence or low agreement should rank an error before a correct hit.
export const ranking = (points: Rank[]) => {
  const errors = points.filter(({ error }) => error);
  const correct = points.filter(({ error }) => !error);
  const pairs = errors.length * correct.length;
  const auc = (key: "score" | "agreement") => {
    if (!pairs) return null;
    let wins = 0;
    for (const a of errors) {
      for (const b of correct) {
        if (a[key] < b[key]) wins++;
        if (a[key] === b[key]) wins += 0.5;
      }
    }
    return wins / pairs;
  };
  return {
    hits: points.length,
    errors: errors.length,
    scoreAUC: auc("score"),
    agreementAUC: auc("agreement"),
  };
};

const stage = () => ({
  targets: 0,
  unstable: 0,
  changedCorrectness: 0,
  fullAndNone: 0,
  repeatChanges: 0,
  initialErrors: 0,
  axes: {} as Record<
    string,
    {
      pairs: number;
      changes: number;
      opposite: number;
      changedCorrectness: number;
      targets: number;
    }
  >,
});
const kinds = ["model", "pipeline", "fixed"] as const;

const record = (stats: ReturnType<typeof stage>, masks: string[], expected: string) => {
  const states = new Set(masks.slice(0, -1));
  stats.targets++;
  if (states.size > 1) stats.unstable++;
  if (states.has(expected) && states.size > 1) stats.changedCorrectness++;
  if (states.has("1".repeat(expected.length)) && states.has("0".repeat(expected.length)))
    stats.fullAndNone++;
  if (masks.at(-1) !== masks[0]) stats.repeatChanges++;
  if (masks[0] !== expected) stats.initialErrors++;
  const changed = new Set<string>();
  for (const { axis, left, right } of edges) {
    const pair = (stats.axes[axis] ??= {
      pairs: 0,
      changes: 0,
      opposite: 0,
      changedCorrectness: 0,
      targets: 0,
    });
    pair.pairs++;
    const a = masks[left]!,
      b = masks[right]!;
    if (a === b) continue;
    pair.changes++;
    changed.add(axis);
    if (a === expected || b === expected) pair.changedCorrectness++;
    if (!a.includes("0") && !b.includes("1")) pair.opposite++;
    if (!a.includes("1") && !b.includes("0")) pair.opposite++;
  }
  for (const axis of changed) stats.axes[axis]!.targets++;
};

export const matchedMetrics = () => {
  const stats = { model: stage(), pipeline: stage(), fixed: stage() };
  const points: Rank[] = [];
  const add = (target: ContextTarget, rows: Decision[]) => {
    const expected = (target.role === "technical" ? "0" : "1").repeat(target.end - target.start);
    if (rows.length !== suffixes.length + 1) throw new Error("Missing context condition");
    for (const key of kinds) {
      const masks = rows.map((row) => row[key]);
      if (masks.some((mask) => mask.length !== expected.length || /[^01]/.test(mask)))
        throw new Error("Bad target mask");
      record(stats[key], masks, expected);
    }
    const first = rows[0]!;
    if (first.confidence === undefined) return;
    const agreement =
      rows.slice(1, -1).filter((row) => row.model === first.model).length / (suffixes.length - 1);
    points.push({ error: first.model !== expected, score: first.confidence, agreement });
  };
  return { add, summary: () => ({ ...stats, ranking: ranking(points) }) };
};
