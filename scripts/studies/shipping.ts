import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { Tokenizer } from "@huggingface/tokenizers";
import * as ort from "onnxruntime-node";
import { resolveConfig } from "../../src/core/config.ts";
import {
  classifyWindows,
  decode,
  newmeanTokens,
} from "../../src/core/detect/semantic/classifier.ts";
import { detectSemantic } from "../../src/core/detect/semantic/detect.ts";
import { condense } from "../../src/core/detect/semantic/repeatedLines.ts";
import { tensor } from "../benchmark/classifier.ts";
import type { Inference } from "../benchmark/v1/inference.ts";
import { directory } from "../benchmark/v1/models.ts";
import { verifyWeights } from "../climb/identity.ts";
import { loadGlinerNode } from "../spike/gliner-node.ts";

const manifest = "docs/evaluation/v1/models.sha256";

const demoAsset = (file: string) => {
  const path = directory("pii-small") + "/" + file;
  const bytes = readFileSync(path);
  const hash = createHash("sha256").update(bytes).digest("hex");
  if (
    !readFileSync(manifest, "utf8")
      .split("\n")
      .includes(hash + "  " + path)
  )
    throw new Error("Unverified demo asset " + path);
  return bytes;
};

const demoRuntime = async (web: boolean) => {
  const weights = demoAsset("model_q4.onnx");
  if (!web) {
    const session = await ort.InferenceSession.create(weights, { intraOpNumThreads: 1 });
    return { session, makeTensor: tensor };
  }
  const wasm = await import("onnxruntime-web/wasm");
  wasm.env.wasm.numThreads = 1;
  const session = await wasm.InferenceSession.create(weights, { executionProviders: ["wasm"] });
  const makeTensor = (ids: number[]) =>
    new wasm.Tensor("int64", BigInt64Array.from(ids, BigInt), [1, ids.length]);
  return { session, makeTensor };
};

// Match the demo worker's label order, windowing and detector selection
// with either native ONNX or single-threaded WebAssembly in Node.
export const loadDemo = async (web: boolean) => {
  const read = (file: string) => JSON.parse(demoAsset(file).toString("utf8"));
  const labels: unknown = read("config.json").tags;
  if (!Array.isArray(labels) || !labels.every((tag) => typeof tag === "string"))
    throw new Error("Invalid demo labels");
  const tokenizer = new Tokenizer(read("tokenizer.json"), read("tokenizer_config.json"));
  const { session, makeTensor } = await demoRuntime(web);
  const infer = async (ids: number[]) => {
    const output = await session.run({
      input_ids: makeTensor(ids),
      attention_mask: makeTensor(ids.map(() => 1)),
    });
    const logits = output.logits?.data;
    if (!(logits instanceof Float32Array)) throw new Error("Missing logits");
    return logits;
  };
  const enabled = new Set(
    resolveConfig()
      .detectors.filter((detector) => detector.enabled && detector.kind === "semantic")
      .map((detector) => detector.id),
  );
  const detect: Inference = async (input) => {
    const condensed = condense(input);
    const { ids, units } = newmeanTokens(condensed.text, tokenizer);
    const logits = await classifyWindows(ids, labels.length, infer, async () => {});
    const spans = decode(condensed.text, units, logits, labels);
    return condensed.expand(spans.filter((span) => enabled.has(span.detector)));
  };
  return { infer: detect, release: () => session.release() };
};

export const loadShipping = async (backend: string): Promise<Inference> => {
  if (backend === "rules") return async () => [];
  if (backend === "demo") return (await loadDemo(false)).infer;
  if (backend !== "desktop") throw new Error("Choose desktop, demo or rules");
  const config = resolveConfig();
  if (config.semantic.model !== "gliner-x-small") throw new Error("Desktop model changed");
  await verifyWeights("gliner-x-small");
  const model = await loadGlinerNode(config.semantic.model);
  return (input) => detectSemantic(input, config.detectors, model, config.semantic.threshold);
};
