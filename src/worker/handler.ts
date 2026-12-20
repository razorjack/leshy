import type { ResolvedConfig } from "../core/config.ts";
import { scrub } from "../core/engine.ts";
import type { Backend } from "./backend.ts";
import type { ScrubOverrides, WorkerRequest, WorkerResponse } from "./protocol.ts";

interface Dependencies {
  loadBackend: () => Promise<Backend>;
  configure: (overrides?: ScrubOverrides) => ResolvedConfig;
  post: (response: WorkerResponse) => void;
}

type ScrubRequest = Extract<WorkerRequest, { kind: "scrub" }>;
const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

const modelLoader = ({ loadBackend, post }: Dependencies) => {
  let pending: Promise<Backend> | undefined;
  let ready: Backend | undefined;
  const get = (id: number) => {
    if (!ready) post({ id, kind: "progress", stage: "loading-model" });
    return (pending ??= loadBackend().then(
      (backend) => {
        ready = backend;
        return backend;
      },
      (error: unknown) => {
        // A failed warmup must not prevent a later scrub from retrying.
        pending = undefined;
        throw error;
      },
    ));
  };
  return { get, clear: () => ready?.clear?.() };
};

const run = async (
  { configure, post }: Dependencies,
  model: ReturnType<typeof modelLoader>,
  { input, id, overrides }: ScrubRequest,
  current: () => boolean,
) => {
  const config = configure(overrides);
  let warning: string | undefined;
  let backend: Backend | undefined;
  if (config.semantic.enabled) {
    try {
      backend = await model.get(id);
    } catch (error: unknown) {
      warning = `Language model unavailable (${message(error)})`;
    }
  }
  if (!current()) return;
  const onWindow = async (done: number, total: number) => {
    if (!current()) throw new Error("superseded");
    post({ id, kind: "progress", stage: "detecting", fraction: done / total });
    // Allow postMessage to deliver a cancellation between model windows.
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    if (!current()) throw new Error("superseded");
  };
  post({ id, kind: "progress", stage: "detecting" });
  const semantic = backend && ((text: string) => backend.detect(text, config, onWindow));
  const result = await scrub(input, { config, semantic });
  if (!current()) return;
  if (warning === undefined) post({ id, kind: "result", result });
  else post({ id, kind: "result", result, warning });
};

export const workerHandler = (dependencies: Dependencies) => {
  const { post } = dependencies;
  const model = modelLoader(dependencies);
  let busy = false;
  let queued: ScrubRequest | undefined;
  let generation = 0;
  const fail = (id: number, error: unknown) => post({ id, kind: "error", message: message(error) });

  // ONNX is not reentrant. The client already canceled intermediate scrubs.
  const drain = async () => {
    if (busy) return;
    busy = true;
    try {
      while (queued) {
        const request = queued;
        queued = undefined;
        const revision = generation;
        const current = () => revision === generation && !queued;
        try {
          await run(dependencies, model, request, current);
        } catch (error: unknown) {
          if (current()) fail(request.id, error);
        } finally {
          // A window already executing at forget can repopulate its cache.
          if (revision !== generation) model.clear();
        }
      }
    } finally {
      busy = false;
    }
  };

  return (request: WorkerRequest) => {
    if (request.kind === "warmup") {
      const { id } = request;
      model.get(id).then(
        () => post({ id, kind: "ready" }),
        (error: unknown) => fail(id, error),
      );
      return;
    }
    if (request.kind === "forget") {
      generation++;
      queued = undefined;
      model.clear();
      return;
    }
    queued = request;
    void drain();
  };
};
