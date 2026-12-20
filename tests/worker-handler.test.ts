import { expect, it, vi } from "vite-plus/test";
import { resolveConfig } from "../src/core/config.ts";
import type { Backend } from "../src/worker/backend.ts";
import { workerHandler } from "../src/worker/handler.ts";
import type { ScrubOverrides, WorkerResponse } from "../src/worker/protocol.ts";

const deferred = <T>() => {
  let complete!: (value: T) => void;
  const promise = new Promise<T>((resolve) => {
    complete = resolve;
  });
  return { promise, complete };
};

const setup = (loadBackend: () => Promise<Backend>) => {
  const events: WorkerResponse[] = [];
  const handle = workerHandler({
    configure: (overrides) => resolveConfig({}, overrides),
    loadBackend,
    post: (event) => events.push(event),
  });
  const scrub = (id: number, overrides?: ScrubOverrides) =>
    handle({ id, kind: "scrub", input: "entry " + id, overrides });
  const forget = () => handle({ id: -1, kind: "forget" });
  const results = () => events.filter((event) => event.kind === "result");
  const wait = async (id: number) => {
    await vi.waitFor(() => expect(results().some((event) => event.id === id)).toBe(true));
    return results().find((event) => event.id === id)!;
  };
  return { scrub, forget, wait, results, events, handle };
};

it("shares warmup and skips a cleared document even if the backend loads later", async () => {
  const loading = deferred<Backend>();
  const load = vi.fn(() => loading.promise);
  const detect = vi.fn(async () => []);
  const worker = setup(load);
  worker.handle({ kind: "warmup", id: 0 });
  worker.scrub(1);
  worker.forget();
  loading.complete({ detect });
  await vi.waitFor(() => expect(worker.events).toContainEqual({ kind: "ready", id: 0 }));
  expect(detect).not.toHaveBeenCalled();
  worker.scrub(2);
  await worker.wait(2);
  expect(load).toHaveBeenCalledTimes(1);
  expect(detect).toHaveBeenCalledTimes(1);
  expect(worker.results().map((result) => result.id)).toEqual([2]);
});

it("clears windows written after forget before starting another request", async () => {
  const entered = deferred<void>();
  const release = deferred<void>();
  const cache: string[] = [];
  const worker = setup(async () => ({
    clear: () => {
      cache.length = 0;
    },
    detect: async (input) => {
      entered.complete();
      await release.promise;
      cache.push(input);
      return [];
    },
  }));
  worker.scrub(1);
  await entered.promise;
  worker.scrub(2);
  worker.forget();
  worker.scrub(3);
  release.complete();
  await worker.wait(3);
  expect(cache).toEqual(["entry 3"]);
  expect(worker.results().map((result) => result.id)).toEqual([3]);
});

it("coalesces revisions at the next window and only publishes the latest result", async () => {
  const entered = deferred<void>();
  const release = deferred<void>();
  const completed: string[] = [];
  const worker = setup(async () => ({
    detect: async (input, _config, report) => {
      entered.complete();
      await release.promise;
      await report(1, 2);
      completed.push(input);
      return [];
    },
  }));
  worker.scrub(1);
  await entered.promise;
  worker.scrub(2);
  worker.scrub(3);
  release.complete();
  await worker.wait(3);
  expect(completed).toEqual(["entry 3"]);
  expect(
    worker.events.filter((event) => event.kind !== "progress").map((event) => event.id),
  ).toEqual([3]);
});

it("warns on startup failure, retries, and distinguishes inference errors", async () => {
  let attempts = 0;
  const worker = setup(async () => {
    if (!attempts++) throw Error("missing weights");
    return {
      detect: async () => {
        throw Error("invalid prediction");
      },
    };
  });
  worker.scrub(1);
  expect((await worker.wait(1)).warning).toContain("missing weights");
  worker.scrub(2);
  await vi.waitFor(() =>
    expect(worker.events).toContainEqual({ id: 2, kind: "error", message: "invalid prediction" }),
  );
  expect(worker.results()).toHaveLength(1);
  worker.scrub(3, { semanticEnabled: false, redact: ["entry"] });
  const result = await worker.wait(3);
  expect(result.warning).toBeUndefined();
  expect(result.result.output).not.toContain("entry");
  expect(attempts).toBe(2);
});
