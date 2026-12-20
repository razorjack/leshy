import type { Case } from "../climb/data.ts";
import { digest } from "../climb/score.ts";
import type { Unit } from "../../src/core/detect/semantic/classifier.ts";
import type { DesktopOutcome } from "./desktop-choice.ts";
import { styleSequences } from "./terminal-score.ts";

// Lowest score in the top tenth of the independent panel, fixed at e742e2b.
export const reviewCutoff = 0.36288116449407076;
const identity = /^[BI]-(GIVEN_NAME|SURNAME|COMPANY_NAME)$/;
export const identityMass = (labels: string[], logits: Float32Array) => {
  if (labels.length !== logits.length || !logits.length) throw Error("Invalid label count");
  const best = Math.max(...logits);
  let name = 0,
    total = 0;
  for (const [i, value] of logits.entries()) {
    const weight = Math.exp(value - best);
    if (identity.test(labels[i]!)) name += weight;
    total += weight;
  }
  if (!Number.isFinite(total)) throw Error("Invalid logits");
  return name / total;
};

export const suggestion = (row: Case, result: DesktopOutcome, units: Unit[], scores: number[]) => {
  if (units.length !== scores.length) throw Error("Missing token score");
  const blocked = new Uint8Array(row.input.length);
  for (const [a, b] of result.ranges) blocked.fill(1, a, b);
  for (const style of styleSequences(row.input))
    blocked.fill(1, style.index, style.index + style[0].length);
  let selected: Unit | undefined;
  let highest = -1;

  const candidates: Unit[] = [];
  for (const [i, unit] of units.entries()) {
    const { start, end } = unit;
    if (blocked.subarray(start, end).some(Boolean) || !/\p{L}/u.test(row.input.slice(start, end)))
      continue;

    candidates.push(unit);
    if (scores[i]! > highest) {
      highest = scores[i]!;
      selected = unit;
    }
  }
  const eligible = candidates.length;
  // Selection ends before consulting the annotations.
  const overlaps = (unit: Unit, index: number) => {
    const g = row.gold[index]!;
    return /\p{L}/u.test(row.input.slice(Math.max(unit.start, g.start), Math.min(unit.end, g.end)));
  };
  const hit = (unit: Unit) => result.wholeIndexes.some((index) => overlaps(unit, index));
  const top = selected;
  const located = top && hit(top);
  const uncovered = top && result.partialIndexes.some((index) => overlaps(top, index));
  return {
    id: digest(row.id),
    incident: row.id.split("/")[1]!,
    format: row.format,
    clean: row.gold.length === 0,
    missed: result.whole > 0,
    eligible,
    highest,
    located: Boolean(located),
    partial: Boolean(uncovered && !located),
    random: eligible ? candidates.filter(hit).length / eligible : 0,
  };
};

export const review = (records: ReturnType<typeof suggestion>[], cutoff?: number) => {
  const selected = records
    .filter((r) => r.eligible)
    .sort((a, b) => b.highest - a.highest || a.id.localeCompare(b.id));
  const misses = records.filter((r) => r.missed);
  const atShare = (share: number) => ({
    share,
    rows: selected.slice(0, Math.floor(records.length * share)),
  });
  const budgets =
    cutoff === undefined
      ? [atShare(0.1), atShare(1)]
      : [{ share: "fixed", rows: selected.filter((r) => r.highest >= cutoff) }];
  return budgets.map(({ share, rows }) => {
    const hits = rows.filter((r) => r.located);
    const random = rows.reduce((sum, r) => sum + r.random, 0);
    return {
      share,
      documents: records.length,
      eligible: selected.length,
      withMiss: misses.length,
      incidentsWithMiss: new Set(misses.map((r) => r.incident)).size,
      flagged: rows.length,
      cleanFlagged: rows.filter((r) => r.clean).length,
      flaggedWithMiss: rows.filter((r) => r.missed).length,
      located: hits.length,
      incidentsLocated: new Set(hits.map((r) => r.incident)).size,
      partialOnly: rows.filter((r) => r.partial).length,
      expectedRandomLocation: random.toFixed(2),
      expectedRandomDocuments: ((misses.length * rows.length) / records.length).toFixed(2),
      lastScore: rows.at(-1)?.highest.toPrecision(6) ?? "",
    };
  });
};
