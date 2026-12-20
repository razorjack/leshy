/// <reference types="vite/client" />
import { Tokenizer } from "@huggingface/tokenizers";
import * as ort from "onnxruntime-web";
import wasmUrl from "onnxruntime-web/ort-wasm-simd-threaded.jsep.wasm?url";
import mjsUrl from "onnxruntime-web/ort-wasm-simd-threaded.jsep.mjs?url";
import { nymInference } from "../scripts/climb/nym.ts";
import { candidate } from "../scripts/race/tracks/nym.ts";
import { windowCache } from "../scripts/studies/nym-cache.ts";
import { modelView } from "../scripts/studies/style-projection.ts";
import { resolveConfig } from "../src/core/config.ts";
import userConfig from "../leshy.config.ts";
import type { Inference } from "../scripts/benchmark/v1/inference.ts";
import { scrub } from "../src/core/engine.ts";
import type { WorkerRequest, WorkerResponse } from "../src/worker/protocol.ts";

// Study-only worker for sequential requests with default detector settings.
// Keep Nym assets and experimental policies out of the shipping bundle.
const asset = async (name: string) => {
  const response = await fetch("/models/nym-small/" + name);
  if (!response.ok) throw new Error("Missing Nym asset: " + name);
  return response;
};

const options = new URL(self.location.href).searchParams;
const withView =
  (infer: Inference): Inference =>
  async (input) => {
    if (!options.has("visible")) return infer(input);
    const view = modelView(input);
    return (await infer(view.text)).map(view.project);
  };

const loadGliner = async () => {
  const { loadBackend } = await import("../src/worker/glinerBackend.ts");
  const config = resolveConfig(userConfig);
  const backend = await loadBackend(config.semantic.model);
  const semantic = withView((input) => backend.detect(input, config, async () => {}));
  return {
    scan: async (input: string) => ({ result: await scrub(input, { config, semantic }) }),
    forget: () => backend.clear?.(),
  };
};

const load = async () => {
  if (options.has("gliner")) return loadGliner();
  ort.env.wasm.wasmPaths = { wasm: wasmUrl, mjs: mjsUrl };
  if (self.crossOriginIsolated)
    ort.env.wasm.numThreads = Math.min(6, Math.ceil(navigator.hardwareConcurrency * 0.6));
  const tokenizer = new Tokenizer(
    await (await asset("tokenizer.json")).json(),
    await (await asset("tokenizer_config.json")).json(),
  );
  const model = await (await asset("config.json")).json();
  const labels = Object.values<string>(model.id2label);
  const bytes = await (await asset("model_int8.onnx")).arrayBuffer();
  const session = await ort.InferenceSession.create(bytes, { executionProviders: ["wasm"] });
  const tensor = (ids: number[]) =>
    new ort.Tensor("int64", BigInt64Array.from(ids, BigInt), [1, ids.length]);
  const run = async (ids: number[]) => {
    const outputs = await session.run({
      input_ids: tensor(ids),
      attention_mask: tensor(ids.map(() => 1)),
    });
    const data = outputs.logits?.data;
    if (!(data instanceof Float32Array)) throw Error("Missing Nym logits");
    return data;
  };
  const infer = nymInference(tokenizer, labels, run);
  const probe = await infer("Please forward the report to Carol Johnson.");
  if (!probe.some((s) => s.type === "person" && s.text === "Carol Johnson"))
    throw new Error("Nym startup probe failed");
  const { config, select } = candidate.build(candidate.defaults);
  const enabled = options.has("cache");
  const cache = windowCache(run, enabled ? 32 : 0);
  const scan = async (input: string) => {
    const request = cache.begin();
    const predict = nymInference(tokenizer, labels, request.run);
    try {
      const semantic = async (text: string) => {
        const spans = await predict(text);
        return select(text, () => spans);
      };
      const result = await scrub(input, { config, semantic: withView(semantic) });
      return { result, windows: request.finish() };
    } catch (error) {
      cache.forget();
      throw error;
    }
  };
  return { scan, forget: cache.forget };
};

let ready: ReturnType<typeof load> | undefined;
let generation = 0;
const execute = async (request: WorkerRequest): Promise<WorkerResponse> => {
  const { id } = request;
  const revision = generation;
  const context = await (ready ??= load());
  if (revision !== generation) throw Error("Stale study request");
  if (request.kind === "warmup") return { id, kind: "ready" };
  if (request.kind !== "scrub" || request.overrides) throw new Error("Unsupported study request");
  return { id, kind: "result", ...(await context.scan(request.input)) };
};

self.addEventListener("message", ({ data }: MessageEvent<WorkerRequest>) => {
  if (data.kind === "forget") {
    generation++;
    void ready?.then(
      (worker) => worker.forget(),
      () => {},
    );
    return;
  }
  execute(data).then(
    (response) => self.postMessage(response),
    (error: unknown) => self.postMessage({ id: data.id, kind: "error", message: String(error) }),
  );
});
