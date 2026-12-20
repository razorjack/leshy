/// <reference types="vite/client" />
import { Tokenizer } from "@huggingface/tokenizers";
import * as ort from "onnxruntime-web";
import wasmUrl from "onnxruntime-web/ort-wasm-simd-threaded.jsep.wasm?url";
import mjsUrl from "onnxruntime-web/ort-wasm-simd-threaded.jsep.mjs?url";
import { nymInference } from "../scripts/climb/nym.ts";
import { candidate } from "../scripts/race/tracks/nym.ts";
import { scrub } from "../src/core/engine.ts";
import type { WorkerRequest, WorkerResponse } from "../src/worker/protocol.ts";

// Study-only worker for sequential requests with default detector settings.
// Keep Nym assets and experimental policies out of the shipping bundle.
const asset = async (name: string) => {
  const response = await fetch("/models/nym-small/" + name);
  if (!response.ok) throw new Error("Missing Nym asset: " + name);
  return response;
};

const load = async () => {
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
  const infer = nymInference(tokenizer, labels, async (ids) => {
    const outputs = await session.run({
      input_ids: tensor(ids),
      attention_mask: tensor(ids.map(() => 1)),
    });
    return outputs.logits?.data;
  });
  const probe = await infer("Please forward the report to Carol Johnson.");
  if (!probe.some((s) => s.type === "person" && s.text === "Carol Johnson"))
    throw new Error("Nym startup probe failed");
  const { config, select } = candidate.build(candidate.defaults);
  return {
    config,
    semantic: async (input: string) => {
      const spans = await infer(input);
      return select(input, () => spans);
    },
  };
};

let ready: ReturnType<typeof load> | undefined;
const execute = async (request: WorkerRequest): Promise<WorkerResponse> => {
  const { id } = request;
  const context = await (ready ??= load());
  if (request.kind === "warmup") return { id, kind: "ready" };
  if (request.kind !== "scrub" || request.overrides) throw new Error("Unsupported study request");
  return { id, kind: "result", result: await scrub(request.input, context) };
};

self.addEventListener("message", ({ data }: MessageEvent<WorkerRequest>) => {
  if (data.kind === "forget") return;
  execute(data).then(
    (response) => self.postMessage(response),
    (error: unknown) => self.postMessage({ id: data.id, kind: "error", message: String(error) }),
  );
});
