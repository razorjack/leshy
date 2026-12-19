import type { Prediction } from "../climb/evaluate.ts";
import { digest } from "../climb/score.ts";
import { coverageDelta, pairedChanges } from "./coverage-delta.ts";
import type { PrecisionCase } from "./precision.ts";
import { observe, runReplay } from "./semantic-replay.ts";

// This diagnostic requires annotations. It can never act as a production filter.
export const disjoint = async (
  rows: PrecisionCase[],
  infer: (input: string, index: number) => Promise<Prediction[] | null>,
) => {
  const early = pairedChanges();
  const late = { removed: 0, restored: 0, clearedAlarms: 0, lossDocuments: 0 };
  const predictions: string[] = [],
    baseline: string[] = [],
    outputs: string[] = [];
  let removed = 0,
    affected = 0;
  for (const [index, row] of rows.entries()) {
    const entries = await infer(row.input, index);
    if (!entries) throw new Error("Missing inference");
    predictions.push(digest(entries));
    const overlaps = (start: number, end: number) =>
      row.gold.some((mark) => mark.start < end && start < mark.end);
    const original = await observe(row, entries);
    baseline.push(original.output);

    const kept = entries.filter((entry) => overlaps(entry.start, entry.end));
    const count = entries.length - kept.length;
    removed += count;
    if (count) affected++;
    const filtered = count ? await observe(row, kept) : original;
    outputs.push(filtered.output);
    early.record(row, original, filtered);

    // Score the final mask only. Removing whole disjoint replacements here
    // cannot uncover a previously covered mark. Merged spans stay intact.
    const retained = original.spans.filter((span) => overlaps(span.sourceStart, span.sourceEnd));
    const delta = coverageDelta(row, original.spans, retained);
    late.removed += original.spans.length - retained.length;
    late.restored += delta.restored;
    if (delta.lost) late.lossDocuments++;
    if (!row.gold.length && original.spans.length) late.clearedAlarms++;
  }
  return {
    corpus: digest(rows),
    predictions: digest(predictions),
    baseline: digest(baseline),
    documents: rows.length,
    early: { removed, affected, ...early.counts, outputs: digest(outputs) },
    late,
  };
};

if (import.meta.main) await runReplay(disjoint);
