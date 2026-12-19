import { loadWasm } from "./wasm-desktop.ts";
import { resolveConfig } from "../../src/core/config.ts";
import { scrub } from "../../src/core/engine.ts";
import { debugCorpus } from "../benchmark/v1/debug.ts";
import { predict, restore, type Prediction } from "../climb/evaluate.ts";
import { digest } from "../climb/score.ts";
import { loadShipping } from "./shipping.ts";

const config = resolveConfig();
const rows = debugCorpus();
const corpus = digest(rows);
if (corpus !== "c644caca7607c648ab6c56b1cd5ea0bd1a63b2ab4d7f9b971f7c40bbb4e03244")
  throw new Error("Edition one corpus changed");

const native = await loadShipping("desktop");
const boundaries = (entries: Prediction[]) =>
  digest(entries.map(({ start, end, type, detector }) => [start, end, type, detector]));

const wasm = await loadWasm();
const disagreement = {
  predictions: 0,
  boundariesOrLabels: 0,
  results: 0,
  resultsWithSameBoundariesAndLabels: 0,
};
const nativeOutputs: string[] = [];
const wasmOutputs: string[] = [];
try {
  for (const { input } of rows) {
    const a = await predict(input, native);
    const b = await predict(input, wasm.infer);
    if (!a || !b) throw new Error("Missing inference");
    const run = async (entries: Prediction[]) =>
      digest(await scrub(input, { config, semantic: async () => restore(input, entries) }));
    const first = await run(a);
    const second = await run(b);
    nativeOutputs.push(first);
    wasmOutputs.push(second);
    const changed = boundaries(a) !== boundaries(b);
    if (digest(a) !== digest(b)) disagreement.predictions++;
    if (changed) disagreement.boundariesOrLabels++;
    if (first !== second) {
      disagreement.results++;
      if (!changed) disagreement.resultsWithSameBoundariesAndLabels++;
    }
  }
} finally {
  await wasm.release();
}
console.log(
  JSON.stringify(
    {
      corpus,
      documents: rows.length,
      disagreement,
      native: digest(nativeOutputs),
      wasm: digest(wasmOutputs),
    },
    null,
    2,
  ),
);
