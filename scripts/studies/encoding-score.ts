import { resolveConfig } from "../../src/core/config.ts";
import { scrub } from "../../src/core/engine.ts";
import { digest, report, score } from "../climb/score.ts";
import { encodingProbes, readValue } from "./encodings.ts";
import { loadShipping } from "./shipping.ts";

const counters = () => ({
  cases: 0,
  unchanged: 0,
  damaged: 0,
  exact: 0,
  comparable: 0,
  different: 0,
  changedControls: 0,
});
type Counts = ReturnType<typeof counters>;
const totals = new Map<string, Counts>();
const backend = process.argv[2] ?? "";
const semantic = await loadShipping(backend);
const config = resolveConfig();
const summary = report();
const outputs: string[] = [];
const examples = encodingProbes();

let reference: string | undefined;
for (const row of examples) {
  const result = await scrub(row.input, { config, semantic });
  const { output, replacements } = result;
  score(summary, row, result);
  outputs.push(digest(result));
  const value = readValue(row, output);
  const gold = row.gold[0];
  const exact =
    gold !== undefined &&
    replacements.length === 1 &&
    replacements.some(
      (span) =>
        span.sourceStart === gold.start && span.sourceEnd === gold.end && span.type === gold.type,
    );
  if (row.format === "json") reference = exact ? value : undefined;
  for (const key of ["all", row.format, row.kind + "/" + row.format]) {
    const count = totals.get(key) ?? counters();
    count.cases++;
    if (value === undefined) count.damaged++;
    if (!gold && output !== row.input) count.changedControls++;
    if (gold && value === row.value) count.unchanged++;
    if (exact) count.exact++;
    if (exact && row.format !== "json" && value !== undefined && reference !== undefined) {
      count.comparable++;
      if (reference !== value) count.different++;
    }
    totals.set(key, count);
  }
}
console.log(
  JSON.stringify(
    {
      backend,
      counts: summary.counts,
      corpus: digest(examples),
      outputs: digest(outputs),
      results: Object.fromEntries(totals),
    },
    null,
    2,
  ),
);
