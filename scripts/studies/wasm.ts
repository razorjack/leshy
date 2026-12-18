import { readFileSync } from "node:fs";
import { Tokenizer } from "@huggingface/tokenizers";
import * as ort from "onnxruntime-web/wasm";
import { resolveConfig } from "../../src/core/config.ts";
import { detectSemantic } from "../../src/core/detect/semantic/detect.ts";
import { Gliner } from "../../src/core/detect/semantic/gliner/runtime.ts";
import type { MakeTensor, OrtSession } from "../../src/core/detect/semantic/gliner/types.ts";
import { models } from "../../src/core/detect/semantic/models.ts";
import { glinerTokenizer } from "../../src/core/detect/semantic/tokenizer.ts";
import { scrub } from "../../src/core/engine.ts";
import { debugCorpus } from "../benchmark/v1/debug.ts";
import { directory } from "../benchmark/v1/models.ts";
import { predict, restore, type Prediction } from "../climb/evaluate.ts";
import { digest } from "../climb/score.ts";
import { loadShipping } from "./shipping.ts";

const config = resolveConfig();
const rows = debugCorpus();
const corpus = digest(rows);
if (corpus !== "c644caca7607c648ab6c56b1cd5ea0bd1a63b2ab4d7f9b971f7c40bbb4e03244")
  throw new Error("Edition one corpus changed");

// The native loader verifies all model files before either runtime reads them.
const native = await loadShipping("desktop");
const loadWasm = async () => {
  const id = "gliner-x-small";
  const model = models[id]!;
  const read = (file: string) => readFileSync(directory(id) + "/" + file);
  const json = (file: string) => JSON.parse(read(file).toString("utf8"));
  const tokenizer = new Tokenizer(json(model.files.tokenizer), json(model.files.tokenizerConfig));
  ort.env.wasm.numThreads = 1;
  const session = await ort.InferenceSession.create(read(model.files.weights), {
    executionProviders: ["wasm"],
  });
  const tensor: MakeTensor = (kind, data, dims) =>
    new ort.Tensor(kind, data as unknown as bigint[], dims);
  const gliner = new Gliner(
    session as unknown as OrtSession,
    tensor,
    glinerTokenizer(tokenizer, model.tokenizerStyle),
    { maxWidth: model.maxWidth, clsTokenId: model.clsTokenId },
  );
  return {
    infer: (input: string) =>
      detectSemantic(input, config.detectors, gliner, config.semantic.threshold),
    release: () => session.release(),
  };
};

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
