import { resolveConfig } from "../../src/core/config.ts";
import { scrub } from "../../src/core/engine.ts";
import type { Inference } from "../benchmark/v1/inference.ts";
import type { Case } from "../climb/data.ts";
import { predict, restore } from "../climb/evaluate.ts";
import { digest, report, score } from "../climb/score.ts";
import { development, validation } from "../race/corpus.ts";
import { contextProbes } from "./contexts.ts";
import { loadShipping } from "./shipping.ts";

const assess = async (examples: Case[], infer: Inference) => {
  const summary = report();
  const predictions = [];
  const outputs = [];
  const config = resolveConfig();
  for (const example of examples) {
    const { input } = example;
    const entries = await predict(input, infer);
    if (!entries) throw new Error("Incomplete study: inference failed");
    predictions.push(entries);
    const run = () => scrub(input, { config, semantic: async () => restore(input, entries) });
    const result = await run();
    const hash = digest(result);
    outputs.push(hash);
    score(summary, example, result, hash === digest(await run()));
  }
  return {
    counts: summary.counts,
    corpus: digest(examples),
    predictions: digest(predictions),
    outputs: digest(outputs),
  };
};

const backend = process.argv[2] ?? "";
const suite = process.argv[3] ?? "main";
if (suite !== "main" && suite !== "contexts") throw new Error("Choose main or contexts");
const infer = await loadShipping(backend);
if (suite === "contexts") {
  const contexts = await assess(contextProbes(), infer);
  console.log(JSON.stringify({ backend, contexts }, null, 2));
} else {
  const dev = await assess(development(), infer);
  const valid = await assess(validation(), infer);
  console.log(JSON.stringify({ backend, dev, valid }, null, 2));
}
