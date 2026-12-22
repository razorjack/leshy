import { AsyncLocalStorage } from "node:async_hooks";
import { createHash } from "node:crypto";
import { createReadStream, readFileSync, readdirSync } from "node:fs";
import { basename } from "node:path";
import { Tokenizer } from "@huggingface/tokenizers";
import { InferenceSession, Tensor } from "onnxruntime-node";
import userConfig from "../../leshy.config.ts";
import { resolveConfig } from "../../src/core/config.ts";
import { detectSemantic } from "../../src/core/detect/semantic/detect.ts";
import { Gliner } from "../../src/core/detect/semantic/gliner/runtime.ts";
import type { MakeTensor } from "../../src/core/detect/semantic/gliner/types.ts";
import { models } from "../../src/core/detect/semantic/models.ts";
import { glinerTokenizer } from "../../src/core/detect/semantic/tokenizer.ts";
import { tensor } from "../benchmark/classifier.ts";
import { backends, directory } from "../benchmark/v1/models.ts";
import { verifyWeights } from "../climb/identity.ts";
import { nymInference } from "../climb/nym.ts";
import type { Model } from "../race/pipeline.ts";
import { batcher, type Feeds } from "./batch.ts";

type Device = "cpu" | "cuda";
type Options = {
  fp32: boolean;
  model: Model;
  device: Device;
  batch: number;
  tokenBudget: number;
  threads: number;
  dir: string;
};
type Trace = { cat: string; args?: { provider?: string; op_name?: string } };

export const operators = (events: Trace[], device: Device) => {
  const counts: Record<string, Record<string, number>> = {};
  for (const { cat, args } of events) {
    if (cat !== "Node" || !args?.provider || !args.op_name) continue;
    const provider = (counts[args.provider] ??= {});
    provider[args.op_name] = (provider[args.op_name] ?? 0) + 1;
  }
  const provider = counts[device === "cuda" ? "CUDAExecutionProvider" : "CPUExecutionProvider"];
  if (!provider || !Object.keys(provider).some((name) => name.includes("MatMul")))
    throw Error("No profiled matrix multiplication on " + device);
  return counts;
};

const gliner = (tokenizer: Tokenizer, submit: (feeds: Feeds) => Promise<Float32Array>) => {
  const config = resolveConfig(userConfig);
  if (config.semantic.model !== "gliner-x-small") throw Error("Desktop model changed");
  const model = models[config.semantic.model]!;
  const make: MakeTensor = (kind, data, dims) => new Tensor(kind, data as bigint[], dims);
  const engine = new Gliner(
    {
      run: async (feeds) => ({ logits: { data: await submit(feeds as Feeds) } }),
    },
    make,
    glinerTokenizer(tokenizer, model.tokenizerStyle),
    model,
  );
  return (input: string) =>
    detectSemantic(input, config.detectors, engine, config.semantic.threshold);
};

const read = <T>(path: string): T => JSON.parse(readFileSync(path, "utf8")) as T;

const adapter = (model: Model, dir: string, submit: (feeds: Feeds) => Promise<Float32Array>) => {
  const tokenizer = new Tokenizer(
    read(dir + "tokenizer.json"),
    read(dir + "tokenizer_config.json"),
  );
  if (model === "gliner") return gliner(tokenizer, submit);
  const labels = Object.values(
    read<{ id2label: Record<string, string> }>(dir + "config.json").id2label,
  );
  return nymInference(tokenizer, labels, (ids) =>
    submit({ input_ids: tensor(ids), attention_mask: tensor(ids.map(() => 1)) }),
  );
};

const alternative = async () => {
  const file = ".benchmark/cuda-assets/model.onnx";
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(file)) hash.update(chunk);
  if (hash.digest("hex") !== "6b349feedf138431e22be9bc26221511e2774503517c8713c0531bee499d4164")
    throw Error("Unverified alternative GLiNER weights");
  return file;
};

const profile = (session: InferenceSession, dir: string, device: Device) => {
  session.endProfiling();
  const files = readdirSync(dir).filter(
    (name) => name.startsWith("warm") && name.endsWith(".json"),
  );
  if (files.length !== 1) throw Error("Missing or ambiguous ONNX profile");
  return operators(read(dir + "/" + files[0]), device);
};

export const load = async ({ model, fp32, device, batch, threads, dir, tokenBudget }: Options) => {
  const id = model === "gliner" ? "gliner-x-small" : "nym-small";
  await verifyWeights(id);
  const path = directory(id) + "/";
  const weights = backends[id].files.find((name) => name.endsWith(".onnx"))!;
  const file = fp32 ? await alternative() : path + basename(weights);
  const session = await InferenceSession.create(file, {
    executionProviders: device === "cuda" ? ["cuda", "cpu"] : ["cpu"],
    intraOpNumThreads: threads,
    interOpNumThreads: 1,
    enableProfiling: true,
    profileFilePrefix: dir + "/warm",
  });
  const queue = batcher(async (feeds) => (await session.run(feeds)).logits!, batch, tokenBudget);
  const context = new AsyncLocalStorage<{
    hash: ReturnType<typeof createHash>;
    windows: number[];
  }>();
  const infer = adapter(model, path, (feeds) => {
    const { hash, windows } = context.getStore()!;
    windows.push(feeds.input_ids!.dims[1]!);
    for (const [name, value] of Object.entries(feeds)) {
      hash.update(JSON.stringify([name, value.type, value.dims]));
      hash.update(value.data as BigInt64Array | Uint8Array);
    }
    return queue.submit(feeds);
  });
  const predict = async (input: string) => {
    const hash = createHash("sha256");
    const windows: number[] = [];
    const result = await context.run({ hash, windows }, () => infer(input));
    const spans = result.map(({ start, end, score, type, detector }) => ({
      start,
      end,
      score,
      type,
      detector,
    }));
    return { feeds: hash.digest("hex"), spans, windows };
  };
  return {
    predict,
    profile: () => profile(session, dir, device),
    sizes: queue.sizes,
    tokens: queue.tokens,
    release: () => session.release(),
  };
};
