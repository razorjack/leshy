import type { Prediction } from "../climb/evaluate.ts";
import { digest } from "../climb/score.ts";
import { pairedChanges } from "./coverage-delta.ts";
import type { PrecisionCase } from "./precision.ts";
import { observe, runReplay } from "./semantic-replay.ts";

// Filter decoded candidates before resolution. Changing the model's decoding
// threshold could also change competing spans and is a different experiment.
const cutoffs = [0.251, 0.26, 0.3, 0.35, 0.4, 0.45, 0.5, 0.6, 0.75, 0.9, null];

const sweep = () =>
  cutoffs.map((cutoff) => ({
    cutoff,
    removed: 0,
    affected: 0,
    changes: pairedChanges(),
    hashes: [] as string[],
  }));

const compare = async (
  row: PrecisionCase,
  entries: Prediction[],
  trials: ReturnType<typeof sweep>,
) => {
  const original = await observe(row, entries);
  let kept = entries;
  let previous = original;
  for (const trial of trials) {
    const { cutoff } = trial;
    const filtered = kept.filter(
      (entry) => entry.detector !== "address" || (cutoff !== null && entry.score >= cutoff),
    );
    // Cutoffs increase, so equal lengths mean an identical prediction list.
    if (filtered.length !== kept.length) previous = await observe(row, filtered);
    kept = filtered;
    trial.hashes.push(previous.output);
    if (kept.length === entries.length) continue;
    trial.affected++;
    trial.removed += entries.length - kept.length;
    trial.changes.record(row, original, previous);
  }
  return original.output;
};

export const addressCutoffs = async (
  rows: PrecisionCase[],
  infer: (input: string, index: number) => Promise<Prediction[] | null>,
) => {
  const trials = sweep();
  const baseline: string[] = [];
  const predictions: string[] = [];
  let addresses = 0,
    overlapping = 0;
  for (const [index, row] of rows.entries()) {
    if (row.gold.some((mark) => mark.type !== "person" && mark.type !== "org"))
      throw new Error("Expected people and companies only");
    const entries = await infer(row.input, index);
    if (!entries) throw new Error("Missing inference");
    predictions.push(digest(entries));
    for (const entry of entries) {
      if (entry.detector !== "address") continue;
      addresses++;
      if (row.gold.some((mark) => mark.start < entry.end && entry.start < mark.end)) overlapping++;
    }
    baseline.push(await compare(row, entries, trials));
  }
  return {
    corpus: digest(rows),
    predictions: digest(predictions),
    baseline: digest(baseline),
    addresses,
    overlapping,
    documents: rows.length,
    results: trials.map(({ cutoff, removed, affected, changes, hashes }) => ({
      cutoff,
      removed,
      affected,
      ...changes.counts,
      outputs: digest(hashes),
    })),
  };
};

if (import.meta.main) await runReplay(addressCutoffs);
