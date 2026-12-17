import * as ort from "onnxruntime-web";
import wasmUrl from "onnxruntime-web/ort-wasm-simd-threaded.jsep.wasm?url";
import mjsUrl from "onnxruntime-web/ort-wasm-simd-threaded.jsep.mjs?url";
import { Tokenizer } from "@huggingface/tokenizers";
import { detectSemantic, WindowCache } from "../core/detect/semantic/detect.ts";
import { models } from "../core/detect/semantic/models.ts";
import { Gliner } from "../core/detect/semantic/gliner/runtime.ts";
import { glinerTokenizer } from "../core/detect/semantic/tokenizer.ts";
import type { MakeTensor, OrtSession } from "../core/detect/semantic/gliner/types.ts";
import type { Backend } from "./backend.ts";

// wasm + mjs are bundled same-origin via ?url (CSP connect-src 'self'); the
// service worker precaches them. JSEP build → WebGPU with a wasm fallback.
ort.env.wasm.wasmPaths = { wasm: wasmUrl, mjs: mjsUrl };
// The default stops at four threads. Six are about a fifth faster on a ten-core
// machine, and the share leaves cores for the UI on a smaller one.
if (self.crossOriginIsolated)
  ort.env.wasm.numThreads = Math.min(6, Math.ceil(navigator.hardwareConcurrency * 0.6));

const verifyInference = async (gliner: Gliner): Promise<void> => {
  const sample =
    '{"assignee":"Bob Smith","note":"escalate to Carol Johnson if unpaid","status":"open"}\r\n';
  const names = await gliner.extractEntities(
    sample,
    ["person", "address", "location", "organization"],
    { threshold: 0.35 },
  );
  for (const name of ["Bob Smith", "Carol Johnson"]) {
    if (!names.some((entity) => entity.text.includes(name)))
      throw new Error("Model failed its startup check");
  }
};

const loadGliner = async (modelId: string): Promise<Gliner> => {
  const model = models[modelId];
  if (!model) throw new Error(`unknown model '${modelId}'`);
  const modelDirectory = `/models/${model.id}`;
  const json = <T>(file: string): Promise<T> =>
    fetch(`${modelDirectory}/${file}`).then((response) => response.json() as Promise<T>);
  const [tokenizerData, tokenizerConfig, weights] = await Promise.all([
    json<ConstructorParameters<typeof Tokenizer>[0]>(model.files.tokenizer),
    json<ConstructorParameters<typeof Tokenizer>[1]>(model.files.tokenizerConfig),
    fetch(`${modelDirectory}/${model.files.weights}`).then((response) => response.arrayBuffer()),
  ]);
  const tokenizer = glinerTokenizer(
    new Tokenizer(tokenizerData, tokenizerConfig),
    model.tokenizerStyle,
  );
  const makeTensor: MakeTensor = (kind, data, dims) =>
    new ort.Tensor(kind, data as unknown as bigint[], dims);

  const start = async (executionProviders: string[]): Promise<Gliner> => {
    const session = await ort.InferenceSession.create(weights, { executionProviders });
    const gliner = new Gliner(session as unknown as OrtSession, makeTensor, tokenizer, {
      maxWidth: model.maxWidth,
      clsTokenId: model.clsTokenId,
    });
    try {
      await verifyInference(gliner);
      return gliner;
    } catch (error) {
      await session.release();
      throw error;
    }
  };

  // Electron on macOS and Windows WebGPU can return empty predictions
  // without throwing. See ADR-0006 for the renderer regression case.
  if (import.meta.env.MODE === "desktop" || navigator.userAgent.includes("Windows"))
    return start(["wasm"]);
  try {
    return await start(["webgpu", "wasm"]);
  } catch {
    return start(["wasm"]);
  }
};

export const loadBackend = async (modelId: string): Promise<Backend> => {
  const gliner = await loadGliner(modelId);
  const cache = new WindowCache();
  return {
    clear: () => cache.clear(),
    detect: (input, config, onWindow) =>
      detectSemantic(input, config.detectors, gliner, config.semantic.threshold, {
        cache,
        onWindow,
      }),
  };
};
