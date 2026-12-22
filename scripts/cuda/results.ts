import { digest } from "../climb/score.ts";
import type { Resolved } from "./replay.ts";
import type { Row } from "./worker.ts";
export const distribution = (values: number[]) => {
  const ordered = [...values].sort((a, b) => a - b);
  if (!ordered.length) throw Error("No observations");
  const percentile = (p: number) => ordered[Math.ceil(p * ordered.length) - 1]!;
  return {
    n: ordered.length,
    median: percentile(0.5),
    p95: percentile(0.95),
    p99: percentile(0.99),
    max: ordered.at(-1)!,
  };
};

type Result = Omit<Resolved, "gaps">;
const key = (s: Row["spans"][number]) => JSON.stringify([s.start, s.end, s.type, s.detector]);
export const hashes = (rows: Result[]) => ({
  feeds: digest(rows.map((r) => r.feeds)),
  predictions: digest(rows.map((r) => r.spans)),
  ranges: digest(rows.map((r) => r.spans.map(key))),
  resolved: digest(rows.map((r) => r.resolved)),
  output: digest(rows.map((r) => r.output)),
  full: digest(rows.map((r) => r.full)),
});

export const compare = (reference: Result[], candidate: Result[]) => {
  if (!reference.length || candidate.length !== reference.length)
    throw Error("Incompatible lengths");
  const changes = {
    inputs: 0,
    predictions: 0,
    ranges: 0,
    resolved: 0,
    output: 0,
    full: 0,
    removed: 0,
    added: 0,
  };
  const differences: number[] = [];
  for (const [i, left] of reference.entries()) {
    const right = candidate[i]!;
    if (left.index !== i || right.index !== i) throw Error("Incompatible order");
    for (const field of ["resolved", "output", "full"] as const)
      if (left[field] !== right[field]) changes[field]++;
    if (left.feeds !== right.feeds) changes.inputs++;
    if (digest(left.spans) !== digest(right.spans)) changes.predictions++;
    if (digest(left.spans.map(key)) !== digest(right.spans.map(key))) changes.ranges++;
    const remaining = [...right.spans];
    for (const span of left.spans) {
      const index = remaining.findIndex((other) => key(other) === key(span));
      if (index === -1) changes.removed++;
      else differences.push(Math.abs(span.score - remaining.splice(index, 1)[0]!.score));
    }
    changes.added += remaining.length;
  }
  return {
    documents: reference.length,
    changes,
    changedScores: differences.filter((v) => v > 0).length,
    absoluteDelta: differences.length ? distribution(differences) : null,
  };
};
