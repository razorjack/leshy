import { resolveConfig } from "../../src/core/config.ts";
import { scrub } from "../../src/core/engine.ts";
import { corpus, type Example } from "../benchmark/corpus.ts";
import { record, report as benchmark } from "../benchmark/score.ts";
import { debugCorpus } from "../benchmark/v1/debug.ts";
import { predict, restore } from "../climb/evaluate.ts";
import { digest, report, score } from "../climb/score.ts";
import { loadShipping } from "./shipping.ts";

const backend = process.argv[2] ?? "";
const infer = await loadShipping(backend);
const config = resolveConfig();

const assess = async (rows: Example[], reference: string) => {
  if (digest(rows) !== reference) throw new Error("Edition 1 corpus changed");
  const edition = benchmark();
  const audit = report();
  const predictions = [];
  const outputs = [];
  for (const row of rows) {
    const { input } = row;
    const entries = await predict(input, infer);
    if (!entries) throw new Error("Missing inference");
    predictions.push(digest(entries));
    const run = () => scrub(input, { config, semantic: async () => restore(input, entries) });
    const result = await run();
    const hash = digest(result);
    outputs.push(hash);
    score(audit, row, result, hash === digest(await run()));
    const spans = result.replacements.map(({ sourceStart, sourceEnd, type }) => ({
      start: sourceStart,
      end: sourceEnd,
      type,
    }));
    record(edition, row, spans);
  }
  return {
    corpus: reference,
    predictions: digest(predictions),
    outputs: digest(outputs),
    edition: edition.overall,
    audit: audit.counts,
  };
};

const fresh = await assess(
  debugCorpus(),
  "c644caca7607c648ab6c56b1cd5ea0bd1a63b2ab4d7f9b971f7c40bbb4e03244",
);
const original = await assess(
  corpus("test"),
  "930d680991c12f7153631fc381293cde3bb865e6fc97590a86c2644ecb662633",
);
console.log(JSON.stringify({ backend, fresh, original }, null, 2));
