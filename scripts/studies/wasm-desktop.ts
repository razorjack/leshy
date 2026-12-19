import { readFileSync } from "node:fs";
import { Tokenizer } from "@huggingface/tokenizers";
import * as ort from "onnxruntime-web/wasm";
import { resolveConfig } from "../../src/core/config.ts";
import { detectSemantic, type WindowCache } from "../../src/core/detect/semantic/detect.ts";
import { Gliner } from "../../src/core/detect/semantic/gliner/runtime.ts";
import type { MakeTensor, OrtSession } from "../../src/core/detect/semantic/gliner/types.ts";
import { models } from "../../src/core/detect/semantic/models.ts";
import { glinerTokenizer } from "../../src/core/detect/semantic/tokenizer.ts";
import { directory } from "../benchmark/v1/models.ts";
import { verifyWeights } from "../climb/identity.ts";

export const loadWasm = async (cache?: WindowCache) => {
  const config = resolveConfig();
  const id = "gliner-x-small";
  await verifyWeights(id);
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
      detectSemantic(input, config.detectors, gliner, config.semantic.threshold, { cache }),
    release: () => session.release(),
  };
};
