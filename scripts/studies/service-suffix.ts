import { predict, type Prediction } from "../climb/evaluate.ts";
import { digest } from "../climb/score.ts";
import type { PrecisionCase } from "./precision.ts";
import { servicePairs } from "./service-pairs.ts";
import { observe, replayRuntime } from "./semantic-replay.ts";

// Compare harmless suffixes with the unrelated name. Only edits to
// the common prefix count, even if a span extends into the new field.
export const serviceSuffix = async (
  rows: PrecisionCase[],
  infer: (input: string) => Promise<Prediction[] | null>,
) => {
  const byId = new Map(rows.map((row) => [row.id, row]));
  const totals = () => ({ alarms: 0, cleared: 0, introduced: 0 });
  const newline = totals(),
    retry = totals(),
    person = totals();
  let alone = 0,
    pairs = 0;
  const predictions: string[] = [];
  for (const row of rows) {
    if (row.gold.length) continue;
    const named = byId.get(row.id.replace(/\/0$/, "/6"));
    if (!named || !named.input.startsWith(row.input + '\nfull_name="'))
      throw new Error("Unmatched prefix");
    const touches = async (sample: PrecisionCase) => {
      const entries = await infer(sample.input);
      if (!entries) throw new Error("Missing inference");
      predictions.push(digest(entries));
      const result = await observe(sample, entries);
      return result.spans.some((span) => span.sourceStart < row.input.length);
    };
    pairs++;
    const before = await touches(row);
    if (before) alone++;
    for (const [sample, result] of [
      [{ ...row, input: row.input + "\n" }, newline],
      [{ ...row, input: row.input + "\nretry=3" }, retry],
      [named, person],
    ] as const) {
      const after = await touches(sample);
      if (after) result.alarms++;
      if (before && !after) result.cleared++;
      if (!before && after) result.introduced++;
    }
  }
  return {
    pairs,
    alone,
    newline,
    retry,
    person,
    corpus: digest(rows),
    predictions: digest(predictions),
  };
};

if (import.meta.main) {
  const [backend, split] = process.argv.slice(2);
  if (!backend || (split !== "explore" && split !== "confirm"))
    throw new Error("Expected backend and split");
  const runtime = await replayRuntime(backend);
  try {
    const study = await serviceSuffix(servicePairs(split), (input) =>
      predict(input, runtime.infer),
    );
    console.log(JSON.stringify({ backend, split, ...study }, null, 2));
  } finally {
    await runtime.release?.();
  }
}
