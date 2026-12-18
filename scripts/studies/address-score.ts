import { resolveConfig } from "../../src/core/config.ts";
import { scrub } from "../../src/core/engine.ts";
import { localeFor } from "../../src/core/generate/faker.ts";
import type { Case } from "../climb/data.ts";
import { predict, restore } from "../climb/evaluate.ts";
import { digest, report, score } from "../climb/score.ts";
import { addressPairs } from "./address-pairs.ts";
import { loadShipping } from "./shipping.ts";

const backend = process.argv[2] ?? "";
const infer = await loadShipping(backend);
const config = resolveConfig();
const outputs: string[] = [];
const predictions: string[] = [];
const assess = async (row: Case) => {
  const { input } = row;
  const entries = await predict(input, infer);
  if (!entries) throw new Error("Missing inference");
  predictions.push(digest(entries));
  const result = await scrub(input, { config, semantic: async () => restore(input, entries) });
  outputs.push(digest(result));
  const summary = report();
  score(summary, row, result);
  if (summary.counts.violations) throw new Error("Broken output on " + row.id);
  const gold = row.gold[0]!;
  const value = input.slice(gold.start, gold.end);
  const exact = result.replacements.find(
    (span) =>
      span.type === gold.type && span.sourceStart === gold.start && span.sourceEnd === gold.end,
  );
  return {
    unsafe: summary.counts.unsafeDocuments,
    fake: exact?.fake,
    locale: localeFor(value),
    excess: summary.counts.excess,
  };
};

const counters = () => ({
  pairs: 0,
  nfcUnsafe: 0,
  nfdUnsafe: 0,
  lost: 0,
  recovered: 0,
  nfcExcess: 0,
  nfdExcess: 0,
  exactBoth: 0,
  different: 0,
  rawLocaleChanges: 0,
  differentWithSameLocale: 0,
});
const results = new Map<string, ReturnType<typeof counters>>();
const rows = [...addressPairs()];
for (const [a, b] of rows) {
  const nfc = await assess(a);
  const nfd = await assess(b);
  for (const group of ["all", a.format]) {
    const count = results.get(group) ?? counters();
    count.pairs++;
    count.nfcUnsafe += nfc.unsafe;
    count.nfdUnsafe += nfd.unsafe;
    count.nfcExcess += nfc.excess;
    count.nfdExcess += nfd.excess;
    count.lost += Number(nfd.unsafe > nfc.unsafe);
    count.recovered += Number(nfd.unsafe < nfc.unsafe);
    if (nfc.fake !== undefined && nfd.fake !== undefined) {
      count.exactBoth++;
      if (nfc.locale !== nfd.locale) count.rawLocaleChanges++;
      if (nfc.fake !== nfd.fake) {
        count.different++;
        if (nfc.locale === nfd.locale) count.differentWithSameLocale++;
      }
    }
    results.set(group, count);
  }
}
console.log(
  JSON.stringify(
    {
      backend,
      corpus: digest(rows),
      predictions: digest(predictions),
      outputs: digest(outputs),
      results: Object.fromEntries(results),
    },
    null,
    2,
  ),
);
