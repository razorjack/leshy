import { Tokenizer } from "@huggingface/tokenizers";
import * as ort from "onnxruntime-web/wasm";
import { classifyWindows, decode, newmeanTokens } from "../core/detect/semantic/classifier.ts";
import { condense } from "../core/detect/semantic/repeatedLines.ts";
import type { Backend } from "./backend.ts";

const asset = async (file: string): Promise<Response> => {
  const response = await fetch(import.meta.env.BASE_URL + file + ".bin");
  if (!response.ok || !response.body) throw new Error("Demo download failed");
  return new Response(response.body.pipeThrough(new DecompressionStream("gzip")));
};

const tensor = (numbers: number[]) =>
  new ort.Tensor("int64", BigInt64Array.from(numbers, BigInt), [1, numbers.length]);

const loadAssets = async () => {
  const [wasm, weights, data, settings, model] = await Promise.all([
    asset("runtime").then((response) => response.arrayBuffer()),
    asset("weights").then((response) => response.arrayBuffer()),
    asset("tokenizer").then((response) => response.json()),
    asset("tokenizer_config").then((response) => response.json()),
    asset("config").then((response) => response.json()),
  ]);
  const tokenizer = new Tokenizer(data, settings);
  const labels: unknown = model.tags;
  if (!Array.isArray(labels) || !labels.every((tag) => typeof tag === "string"))
    throw new Error("Invalid demo model labels");
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmBinary = wasm;
  const session = await ort.InferenceSession.create(weights, { executionProviders: ["wasm"] });
  return { session, labels, tokenizer };
};

export const loadBackend = async (): Promise<Backend> => {
  const { session, labels, tokenizer } = await loadAssets();
  const infer = async (ids: number[]) => {
    const output = await session.run({
      input_ids: tensor(ids),
      attention_mask: tensor(ids.map(() => 1)),
    });
    const logits = output.logits?.data;
    if (!(logits instanceof Float32Array)) throw new Error("Missing classifier output");
    return logits;
  };
  const predict = async (input: string, onWindow: Parameters<Backend["detect"]>[2]) => {
    const { ids, units } = newmeanTokens(input, tokenizer);
    const logits = await classifyWindows(ids, labels.length, infer, onWindow);
    return decode(input, units, logits, labels);
  };
  const probe = await predict("handed over to Carol Johnson", async () => {});
  if (!probe.some((span) => span.type === "person" && span.text === "Carol Johnson")) {
    await session.release();
    throw new Error("Demo model failed its startup check");
  }
  return {
    detect: async (input, config, onWindow) => {
      const enabled = new Set(
        config.detectors
          .filter((detector) => detector.enabled && detector.kind === "semantic")
          .map((detector) => detector.id),
      );
      if (!enabled.size) return [];
      const condensed = condense(input);
      const spans = await predict(condensed.text, onWindow);
      return condensed.expand(spans.filter((span) => enabled.has(span.detector)));
    },
  };
};
