import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import * as native from "onnxruntime-node";
import * as web from "onnxruntime-web/wasm";
import { digest } from "../climb/score.ts";

export type Mode = "native2" | "native1" | "wasm1";
export const webVersion = web.env.versions.web;
web.env.wasm.numThreads = 1;

let mode: Mode;
let active: native.InferenceSession | undefined;
export const select = (backend: Mode) => {
  if (active) throw Error("Session still open");
  mode = backend;
};

export const close = async () => {
  if (!active) throw Error("Adapter bypassed probe");
  await active.release();
  active = undefined;
};

const fingerprint = (tensor: native.Tensor) => {
  const { data, dims, type } = tensor;
  if (!ArrayBuffer.isView(data)) throw Error("Expected numeric tensor");
  const bytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  return [type, dims, createHash("sha256").update(bytes).digest("hex")];
};

type Trace = { feeds: string; logits: string; shape: string; values: Float32Array };
let trace: Trace[] = [];
export const takeTrace = () => {
  if (!trace.length) throw Error("No inference calls");
  const calls = trace;
  trace = [];
  return calls;
};

// Only the benchmark adapters import this facade. Pass the original tensor objects through.
export { Tensor } from "onnxruntime-node";
export const InferenceSession = {
  create: async (path: string, options: native.InferenceSession.SessionOptions) => {
    if (
      active ||
      options.interOpNumThreads !== 1 ||
      options.intraOpNumThreads !== (mode === "native2" ? 2 : 1)
    )
      throw Error("Unexpected session settings");
    const session =
      mode === "wasm1"
        ? await web.InferenceSession.create(readFileSync(path), { executionProviders: ["wasm"] })
        : await native.InferenceSession.create(path, options);
    active = session;
    return {
      run: async (feeds: Record<string, native.Tensor>) => {
        const input = digest(
          Object.keys(feeds)
            .sort()
            .map((key) => [key, fingerprint(feeds[key]!)]),
        );
        const result = await session.run(feeds);
        const logits = result.logits;
        if (
          !logits ||
          !(logits.data instanceof Float32Array) ||
          !logits.data.every(Number.isFinite)
        )
          throw Error("Unexpected logits");
        trace.push({
          feeds: input,
          logits: digest(fingerprint(logits)),
          shape: digest(logits.dims),
          values: logits.data.slice(),
        });
        return result;
      },
    };
  },
};
