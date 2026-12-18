import { resolveConfig } from "../../src/core/config.ts";
import { scrub } from "../../src/core/engine.ts";
import { predict, restore } from "../climb/evaluate.ts";
import { digest, report, score } from "../climb/score.ts";
import { neighborSlots } from "./neighbors.ts";
import { loadShipping } from "./shipping.ts";

const backend = process.argv[2] ?? "";
const infer = await loadShipping(backend);
const config = resolveConfig();
const summary = report();
const samples = neighborSlots();
const outputs: string[] = [];
const predictions: string[] = [];
const counters = () => ({ pairs: 0, alone: 0, beside: 0, gained: 0, lost: 0 });
type Counts = ReturnType<typeof counters>;
const totals = new Map<string, Counts>();
const compare = (key: string, alone: boolean, beside: boolean) => {
  const row = totals.get(key) ?? counters();
  row.pairs++;
  if (alone) row.alone++;
  if (beside) row.beside++;
  if (!alone && beside) row.gained++;
  if (alone && !beside) row.lost++;
  totals.set(key, row);
};

// The same literal in the same slot, with only its neighbor changed.
// Any replacement touching a technical label counts, including partial ones.
const measure = async ({ example, first, second }: (typeof samples)[number]) => {
  const { input } = example;
  const entries = await predict(input, infer);
  if (!entries) throw new Error("Missing inference");
  predictions.push(digest(entries));
  const result = await scrub(input, { config, semantic: async () => restore(input, entries) });
  outputs.push(digest(result));
  score(summary, example, result);
  const touched = ({ start, end }: typeof first) =>
    result.replacements.some(
      ({ sourceStart, sourceEnd }) => sourceStart < end && start < sourceEnd,
    );
  const predicted = ({ start, end }: typeof first) =>
    entries.some((entry) => entry.start < end && start < entry.end);
  return {
    predicted: { first: predicted(first), second: predicted(second) },
    replaced: { first: touched(first), second: touched(second) },
  };
};

for (let i = 0; i < samples.length; i += 4) {
  const both = await measure(samples[i]!);
  const person = await measure(samples[i + 1]!);
  const org = await measure(samples[i + 2]!);
  const neither = await measure(samples[i + 3]!);
  for (const stage of ["predicted", "replaced"] as const) {
    for (const layout of ["all", samples[i]!.example.format]) {
      const key = stage + "/" + layout + "/";
      compare(key + "person", person[stage].first, both[stage].first);
      compare(key + "org", org[stage].second, both[stage].second);
      compare(key + "label", neither[stage].first, org[stage].first);
      compare(key + "setting", neither[stage].second, person[stage].second);
    }
  }
}
console.log(
  JSON.stringify(
    {
      backend,
      counts: summary.counts,
      corpus: digest(samples),
      predictions: digest(predictions),
      outputs: digest(outputs),
      results: Object.fromEntries(totals),
    },
    null,
    2,
  ),
);
