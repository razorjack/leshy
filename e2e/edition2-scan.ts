import type { WorkerRequest, WorkerResponse, ScrubOverrides } from "../src/worker/protocol.ts";
import type { ScrubResult } from "../src/core/types.ts";
import type { Host } from "./edition2-host.ts";

export interface Request {
  input: string;
  forget: boolean;
  overrides?: ScrubOverrides;
}
export const scan = async ({ page, worker }: Host, rows: Request[], timing = false) =>
  page.evaluate(
    async ({ worker, rows, timing }) => {
      const instance = new Worker(worker, { type: "module" });
      const request = (message: WorkerRequest) =>
        new Promise<WorkerResponse>((resolve, reject) => {
          const timer = setTimeout(() => reject(Error("Timeout at " + message.id)), 180000);
          instance.onerror = (error) => reject(Error(error.message));
          instance.onmessage = ({ data }: MessageEvent<WorkerResponse>) => {
            if (data.kind === "progress") return;
            clearTimeout(timer);
            if (data.id !== message.id) reject(Error("Unexpected revision " + data.id));
            else if (data.kind === "error") reject(Error(data.message + " at " + message.id));
            else resolve(data);
          };
          instance.postMessage(message);
        });
      try {
        const now = () => (timing ? performance.now() : 0);
        const start = now();
        const ready = await request({ kind: "warmup", id: -1 });
        if (ready.kind !== "ready") throw Error("Model unavailable");
        const warmup = now() - start;
        const results: ScrubResult[] = [];
        const durations: number[] = [];
        for (const [id, row] of rows.entries()) {
          if (row.forget) instance.postMessage({ kind: "forget", id: -2 } satisfies WorkerRequest);
          const before = now();
          const response = await request({
            kind: "scrub",
            id,
            input: row.input,
            overrides: row.overrides,
          });
          if (timing) durations.push(now() - before);
          if (response.kind !== "result" || response.warning) throw Error("Fallback at " + id);
          results.push(response.result);
        }
        return {
          results,
          timing: timing ? { warmup, durations } : null,
          environment: {
            isolated: crossOriginIsolated,
            cores: navigator.hardwareConcurrency,
            agent: navigator.userAgent,
          },
        };
      } finally {
        instance.terminate();
      }
    },
    { worker, rows, timing },
  );

// Supersede a multi-window document as soon as the worker acknowledges detection.
export const supersede = async ({ page, worker }: Host, long: string, last: string) =>
  page.evaluate(
    async ({ worker, long, last }) => {
      const instance = new Worker(worker, { type: "module" });
      try {
        return await new Promise<{ stale: boolean; result: ScrubResult }>((resolve, reject) => {
          const timer = setTimeout(() => reject(Error("No final revision")), 180000);
          let sent = false,
            stale = false;
          instance.onerror = (e) => reject(Error(e.message));
          instance.onmessage = ({ data }: MessageEvent<WorkerResponse>) => {
            if (data.kind === "progress") {
              if (!sent && data.stage === "detecting" && data.id === 1) {
                sent = true;
                instance.postMessage({ kind: "scrub", id: 2, input: last } satisfies WorkerRequest);
              }
              return;
            }
            if (data.kind !== "result" || data.warning) return reject(Error("Supersession failed"));
            if (data.id === 1) {
              stale = true;
              return;
            }
            if (data.id !== 2 || !sent) return reject(Error("Bad revision"));
            clearTimeout(timer);
            resolve({ stale, result: data.result });
          };
          instance.postMessage({ kind: "scrub", id: 1, input: long } satisfies WorkerRequest);
        });
      } finally {
        instance.terminate();
      }
    },
    { worker, long, last },
  );
