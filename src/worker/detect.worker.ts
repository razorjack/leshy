import userConfig from "../../leshy.config.ts";
import type { Span } from "../core/types.ts";
import type { ResolvedConfig } from "../core/config.ts";
import { resolveConfig } from "../core/config.ts";
import { scrub } from "../core/engine.ts";
import type { Backend } from "./backend.ts";
import type { WorkerRequest, WorkerResponse, WorkerStage } from "./protocol.ts";

const baseConfig = resolveConfig(userConfig);

const loadBackend = async (): Promise<Backend> => {
  if (import.meta.env.MODE === "demo") {
    const demo = await import("./demoBackend.ts");
    return demo.loadBackend();
  }
  const gliner = await import("./glinerBackend.ts");
  return gliner.loadBackend(baseConfig.semantic.model);
};

let backendPromise: Promise<Backend> | undefined;
let ready: Backend | undefined;

const getBackend = (): Promise<Backend> =>
  (backendPromise ??= loadBackend().then(
    (backend) => {
      ready = backend;
      return backend;
    },
    (error: unknown) => {
      // Forget the failure so the next scrub retries. Caching the rejected
      // promise would disable the model until the page reloads, even when the
      // cause was a cold cache or a dropped connection.
      backendPromise = undefined;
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
  if (!ready) progress(requestId, "loading-model");

  try {
    const backend = await getBackend();
    return {
      semantic: (input) =>
        backend.detect(input, config, (done, total) => reportWindow(requestId, done, total)),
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
    if (!ready) progress(request.id, "loading-model");
    getBackend().then(
      () => post({ id: request.id, kind: "ready" }),
      (error: unknown) => fail(request.id, error),
    );
    return;
  }
  if (request.kind === "forget") {
    queued = undefined;
    ready?.clear?.();
    return;
  }
  queued = request;
  void drain();
});
