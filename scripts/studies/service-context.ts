import { predict, type Prediction } from "../climb/evaluate.ts";
import { digest } from "../climb/score.ts";
import { servicePairs } from "./service-pairs.ts";
import { observe, replayRuntime } from "./semantic-replay.ts";
import type { PrecisionCase } from "./precision.ts";

type Infer = (input: string) => Promise<Prediction[] | null>;

const compare = async (short: PrecisionCase, long: PrecisionCase, infer: Infer) => {
  const end = short.input.length;
  if (!long.input.startsWith(short.input + '\nfull_name="')) throw new Error("Unmatched prefix");
  const alone = await infer(short.input);
  const extended = await infer(long.input);
  if (!alone || !extended) throw new Error("Missing inference");

  // A span straddling the join cannot be moved without changing its extent.
  if (extended.some((p) => p.start < end && p.end > end)) return;
  const prefix = extended.filter((p) => p.end <= end);
  const suffix = extended.filter((p) => p.start >= end);
  const touches = async (row: PrecisionCase, entries: Prediction[]) => {
    const result = await observe(row, entries);
    return result.spans.some((span) => span.sourceStart < end);
  };
  return {
    short: await touches(short, alone),
    long: await touches(long, extended),
    shortWithLongPredictions: await touches(short, prefix),
    longWithShortPredictions: await touches(long, [...alone, ...suffix]),
    predictions: digest([alone, extended]),
  };
};

// Cross input context with model context while holding suffix predictions
// fixed on the longer document. Count only edits inside the original record.
export const serviceContext = async (rows: PrecisionCase[], infer: Infer) => {
  const counts = {
    pairs: 0,
    crossing: 0,
    alone: 0,
    extended: 0,
    cleared: 0,
    introduced: 0,
    followsPredictions: 0,
    followsDocument: 0,
    interaction: 0,
  };
  const results = [];
  const byId = new Map(rows.map((row) => [row.id, row]));
  for (const short of rows) {
    if (short.gold.length) continue;
    const long = byId.get(short.id.replace(/\/0$/, "/6"));
    if (!long) throw new Error("Missing unrelated-person variant");
    counts.pairs++;
    const result = await compare(short, long, infer);
    if (!result) {
      counts.crossing++;
      continue;
    }
    results.push(result);
    if (result.short) counts.alone++;
    if (result.long) counts.extended++;
    if (result.short === result.long) continue;
    if (result.short) counts.cleared++;
    else counts.introduced++;
    if (
      result.shortWithLongPredictions === result.long &&
      result.longWithShortPredictions === result.short
    )
      counts.followsPredictions++;
    else if (
      result.shortWithLongPredictions === result.short &&
      result.longWithShortPredictions === result.long
    )
      counts.followsDocument++;
    else counts.interaction++;
  }
  return { ...counts, corpus: digest(rows), outcomes: digest(results) };
};

if (import.meta.main) {
  const [backend, split] = process.argv.slice(2);
  if (!backend || (split !== "explore" && split !== "confirm"))
    throw new Error("Expected backend and split");
  const runtime = await replayRuntime(backend);
  try {
    const study = await serviceContext(servicePairs(split), (input) =>
      predict(input, runtime.infer),
    );
    console.log(JSON.stringify({ backend, split, ...study }, null, 2));
  } finally {
    await runtime.release?.();
  }
}
