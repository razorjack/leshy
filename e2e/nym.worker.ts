/// <reference types="vite/client" />
import { Tokenizer } from "@huggingface/tokenizers";
import * as ort from "onnxruntime-web";
import wasmUrl from "onnxruntime-web/ort-wasm-simd-threaded.jsep.wasm?url";
import mjsUrl from "onnxruntime-web/ort-wasm-simd-threaded.jsep.mjs?url";
import { nymInference } from "../scripts/climb/nym.ts";
import { desktopNym } from "../scripts/studies/nym-config.ts";
import { windowCache } from "../scripts/studies/nym-cache.ts";
import { organizationReading } from "../scripts/studies/context-reading.ts";
import { nearbySpans } from "../scripts/studies/context-nearby.ts";
import { localReading } from "../scripts/studies/local-reading.ts";
import { modelView } from "../scripts/studies/style-projection.ts";
import { resolveConfig } from "../src/core/config.ts";
import userConfig from "../leshy.config.ts";
import type { Inference } from "../scripts/benchmark/v1/inference.ts";
import type { Prediction } from "../scripts/climb/evaluate.ts";
import type { Span } from "../src/core/types.ts";
import type { Backend } from "../src/worker/backend.ts";
import { workerHandler } from "../src/worker/handler.ts";
import type { ResolvedConfig } from "../src/core/config.ts";
import type { WorkerRequest, ScrubOverrides } from "../src/worker/protocol.ts";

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
    if (options.has("blank")) {
      const masked = input.replaceAll("\x1b", " ");
      return (await infer(masked)).map((span) => ({
        ...span,
        text: input.slice(span.start, span.end),
      }));
    }
    if (options.has("line") || options.has("context")) {
      const extra = options.has("context") ? organizationReading : undefined;
      return localReading(
        infer,
        { support: "either", minimum: 0.8, unconditional: 0.98 },
        extra,
        options.has("nearby") ? nearbySpans : undefined,
      )(input);
    }
    if (!options.has("visible")) return infer(input);
    const view = modelView(input);
    return (await infer(view.text)).map(view.project);
  };

let trace: Prediction[] | undefined;
const observed = (spans: Span[]) => {
  if (options.has("trace"))
    trace = spans.map(({ start, end, detector, type, score }) => ({
      start,
      end,
      detector,
      type,
      score,
    }));
  return spans;
};

const policies = new WeakMap<ResolvedConfig, ReturnType<typeof desktopNym>["select"]>();
let windows: { hits: number; misses: number } | undefined;

const configure = (overrides?: ScrubOverrides) => {
  windows = undefined;
  trace = undefined;
  if (options.has("gliner")) return resolveConfig(userConfig, overrides);
  const { config, select } = desktopNym(userConfig, overrides);
  policies.set(config, select);
  return config;
};

const loadGliner = async (): Promise<Backend> => {
  const { loadBackend } = await import("../src/worker/glinerBackend.ts");
  const backend = await loadBackend(resolveConfig(userConfig).semantic.model);
  return {
    clear: backend.clear,
    detect: (input, config, onWindow) =>
      withView(async (text) => observed(await backend.detect(text, config, onWindow)))(input),
  };
};

const loadNym = async (): Promise<Backend> => {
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
  try {
    const probe = await infer("Please forward the report to Carol Johnson.");
    if (!probe.some((s) => s.type === "person" && s.text === "Carol Johnson"))
      throw new Error("Nym startup probe failed");
  } catch (error) {
    await session.release();
    throw error;
  }
  const cache = windowCache(run, options.has("cache") ? 32 : 0);
  const detect: Backend["detect"] = async (input, config, onWindow) => {
    const select = policies.get(config);
    if (!select) throw Error("Missing Nym policy");
    const request = cache.begin();
    const predict = nymInference(tokenizer, labels, request.run, onWindow);
    try {
      const semantic = withView(async (text) => select(text, observed(await predict(text))));
      const spans = await semantic(input);
      windows = request.finish();
      return spans;
    } catch (error) {
      cache.forget();
      throw error;
    }
  };
  return { detect, clear: cache.forget };
};

const handle = workerHandler({
  configure,
  loadBackend: options.has("gliner") ? loadGliner : loadNym,
  post: (response) => {
    if (response.kind === "result" && trace) self.postMessage({ ...response, windows, trace });
    else if (response.kind === "result" && windows) self.postMessage({ ...response, windows });
    else self.postMessage(response);
  },
});
self.addEventListener("message", ({ data }: MessageEvent<WorkerRequest>) => handle(data));
