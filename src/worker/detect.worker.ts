import * as ort from "onnxruntime-web";
import wasmUrl from "onnxruntime-web/ort-wasm-simd-threaded.jsep.wasm?url";
import mjsUrl from "onnxruntime-web/ort-wasm-simd-threaded.jsep.mjs?url";
import { Tokenizer } from "@huggingface/tokenizers";
import userConfig from "../../leshy.config.ts";
import type { Span } from "../core/types.ts";
import type { ResolvedConfig } from "../core/config.ts";
import { resolveConfig } from "../core/config.ts";
import { scrub } from "../core/engine.ts";
import { detectSemantic, WindowCache } from "../core/detect/semantic/detect.ts";
import { models } from "../core/detect/semantic/models.ts";
import { Gliner } from "../core/detect/semantic/gliner/runtime.ts";
import { glinerTokenizer } from "../core/detect/semantic/tokenizer.ts";
import type { MakeTensor, OrtSession } from "../core/detect/semantic/gliner/types.ts";
import type { WorkerRequest, WorkerResponse, WorkerStage } from "./protocol.ts";

// wasm + mjs are bundled same-origin via ?url (CSP connect-src 'self'); the
// service worker precaches them. JSEP build → WebGPU with a wasm fallback.
ort.env.wasm.wasmPaths = { wasm: wasmUrl, mjs: mjsUrl };
// The default stops at four threads. Six are about a fifth faster on a ten-core
// machine, and the share leaves cores for the UI on a smaller one.
if (self.crossOriginIsolated)
  ort.env.wasm.numThreads = Math.min(6, Math.ceil(navigator.hardwareConcurrency * 0.6));

const baseConfig = resolveConfig(userConfig);

// The model is heavy (~180 MB): load it once, lazily, and share the promise.
let glinerPromise: Promise<Gliner> | undefined;
let glinerReady = false;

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

const loadGliner = async (): Promise<Gliner> => {
  const model = models[baseConfig.semantic.model];
  if (!model) throw new Error(`unknown model '${baseConfig.semantic.model}'`);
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

const getGliner = (): Promise<Gliner> =>
  (glinerPromise ??= loadGliner().then(
    (gliner) => {
      glinerReady = true;
      return gliner;
    },
    (error: unknown) => {
      // Forget the failure so the next scrub retries. Caching the rejected
      // promise would disable the model until the page reloads, even when the
      // cause was a cold cache or a dropped connection.
      glinerPromise = undefined;
      throw error;
    },
  ));

type ScrubRequest = Extract<WorkerRequest, { kind: "scrub" }>;

const post = (response: WorkerResponse): void => self.postMessage(response);
const progress = (id: number, stage: WorkerStage, fraction?: number): void =>
  post({ id, kind: "progress", stage, fraction });
const fail = (id: number, error: unknown): void =>
  post({ id, kind: "error", message: message(error) });

const message = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

const windowCache = new WindowCache();

// The session runs on this thread, so newer requests are only delivered when
// the event loop turns. Without this a superseded scan would run to its end.
const nextTurn = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

const reportWindow = async (requestId: number, done: number, total: number): Promise<void> => {
  progress(requestId, "detecting", done / total);
  await nextTurn();
  if (queued) throw new Error("superseded");
};

interface SemanticState {
  semantic?: (input: string) => Promise<Span[]>;
  warning?: string;
}

const prepareSemantic = async (
  config: ResolvedConfig,
  requestId: number,
): Promise<SemanticState> => {
  if (!config.semantic.enabled) return {};
  if (!glinerReady) progress(requestId, "loading-model");

  try {
    const gliner = await getGliner();
    return {
      semantic: (input) =>
        detectSemantic(input, config.detectors, gliner, config.semantic.threshold, {
          cache: windowCache,
          onWindow: (done, total) => reportWindow(requestId, done, total),
        }),
    };
  } catch (error: unknown) {
    // Recall first: the rule-based layers still catch most of the fixture
    // set, so a failed download (offline first launch, dropped connection)
    // degrades detection instead of disabling it.
    return {
      warning: `Language model unavailable (${message(error)})`,
    };
  }
};

const runScrub = async (request: ScrubRequest): Promise<void> => {
  const config = resolveConfig(userConfig, request.overrides);
  const semanticState = await prepareSemantic(config, request.id);

  progress(request.id, "detecting");
  const scrubResult = await scrub(request.input, { config, semantic: semanticState.semantic });
  if (semanticState.warning === undefined) {
    post({ id: request.id, kind: "result", result: scrubResult });
  } else {
    post({
      id: request.id,
      kind: "result",
      result: scrubResult,
      warning: semanticState.warning,
    });
  }
};

// The ONNX session is not reentrant, so scrubs run one at a time. While one is
// running only the latest queued request survives — intermediate ones are
// dropped (the client has already superseded them).
let busy = false;
let queued: ScrubRequest | undefined;

const drain = async (): Promise<void> => {
  if (busy) return;
  busy = true;
  try {
    while (queued) {
      const request = queued;
      queued = undefined;
      await runScrub(request).catch((error: unknown) => fail(request.id, error));
    }
  } finally {
    busy = false;
  }
};

self.addEventListener("message", (event: MessageEvent<WorkerRequest>) => {
  const request = event.data;
  if (request.kind === "warmup") {
    // Warmup never runs inference, so it is safe outside the scrub queue.
    if (!glinerReady) progress(request.id, "loading-model");
    getGliner().then(
      () => post({ id: request.id, kind: "ready" }),
      (error: unknown) => fail(request.id, error),
    );
    return;
  }
  if (request.kind === "forget") {
    queued = undefined;
    windowCache.clear();
    return;
  }
  queued = request;
  void drain();
});
