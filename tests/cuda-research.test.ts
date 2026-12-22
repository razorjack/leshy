import { credits } from "../scripts/cuda/credits.ts";
import { expect, it } from "vite-plus/test";
import { Tensor } from "onnxruntime-node";
import { batcher, split, stack } from "../scripts/cuda/batch.ts";
import { compare, distribution } from "../scripts/cuda/results.ts";
import { operators } from "../scripts/cuda/runtime.ts";
import { partition } from "../scripts/cuda/batch.ts";
import { directory, distribute, plan, preset } from "../scripts/cuda/plan.ts";
import { corpus, stress } from "../scripts/cuda/corpus.ts";
import { uniqueScores, exposure } from "../scripts/cuda/audit.ts";
import { checkBackends, replayTrack } from "../scripts/cuda/verify.ts";
import { digest } from "../scripts/climb/score.ts";

const ids = (...values: number[]) => new Tensor("int64", values.map(BigInt), [1, values.length]);

it("pads token and span axes separately and slices GLiNER logits by words", () => {
  const rows = [1, 2].map((n) => ({
    input_ids: ids(1, 2, 3),
    text_lengths: ids(n),
    span_idx: new Tensor(
      "int64",
      Array.from({ length: 2 * n }, (_, i) => BigInt(i)),
      [1, n, 2],
    ),
    span_mask: new Tensor("bool", new Uint8Array(n).fill(1), [1, n]),
  }));
  const batch = stack(rows);
  expect(batch.span_idx!.dims).toEqual([2, 2, 2]);
  expect([...batch.span_idx!.data]).toEqual([0n, 1n, 0n, 0n, 0n, 1n, 2n, 3n]);
  expect([...batch.span_mask!.data]).toEqual([1, 0, 1, 1]);
  const logits = new Tensor("float32", [1, 2, 0, 0, 3, 4, 5, 6], [2, 2, 1, 2]);
  expect(split(rows, logits).map((values) => [...values])).toEqual([
    [1, 2],
    [3, 4, 5, 6],
  ]);
});

it("groups Nym windows, flushes a partial retry and rejects malformed results", async () => {
  const queue = batcher(async (feeds) => {
    const ids = feeds.input_ids!;
    return new Tensor("float32", Array.from(ids.data as BigInt64Array, Number), [...ids.dims, 1]);
  }, 2);
  const a = { input_ids: ids(5, 6) },
    b = { input_ids: ids(7) };
  const outputs = await Promise.all([queue.submit(a), queue.submit(b)]);
  expect(outputs.map((values) => [...values])).toEqual([[5, 6], [7]]);
  expect([...(await queue.submit(b))]).toEqual([7]);
  expect(queue.sizes).toEqual([2, 1]);
  expect(() => split([a], new Tensor("float32", [1], [1, 1, 1]))).toThrow();
  expect(() => split([b], new Tensor("float32", [NaN], [1, 1, 1]))).toThrow();
  const failed = batcher(async () => {
    throw Error("failed");
  }, 2);
  expect(
    (await Promise.allSettled([failed.submit(a), failed.submit(b)])).map((r) => r.status),
  ).toEqual(["rejected", "rejected"]);
});

it("rejects a CPU fallback and a CUDA copy without CUDA matrix computation", () => {
  const cpu = { cat: "Node", args: { provider: "CPUExecutionProvider", op_name: "MatMulInteger" } };
  const copy = {
    cat: "Node",
    args: { provider: "CUDAExecutionProvider", op_name: "MemcpyToHost" },
  };
  expect(() => operators([cpu, copy], "cuda")).toThrow();
  const cuda = { cat: "Node", args: { provider: "CUDAExecutionProvider", op_name: "MatMul" } };
  expect(operators([cpu, copy, cuda], "cuda").CPUExecutionProvider).toEqual({ MatMulInteger: 1 });
});

it("separates changed scores, unmatched spans and resolved output differences", () => {
  const span = { start: 1, end: 3, type: "person", detector: "person", score: 0.5 };
  const row = {
    index: 0,
    windows: [],
    ms: 2,
    feeds: "a",
    spans: [span],
    resolved: "r",
    output: "b",
    full: "c",
  };
  const changed = compare([row], [{ ...row, spans: [{ ...span, score: 0.75 }] }]);
  expect(changed.changes).toMatchObject({ predictions: 1, ranges: 0, output: 0 });
  expect(changed.absoluteDelta?.max).toBe(0.25);
  expect(
    compare([row], [{ ...row, spans: [{ ...span, end: 4 }], output: "d" }]).changes,
  ).toMatchObject({ ranges: 1, output: 1, added: 1, removed: 1 });
  expect(() => compare([row], [])).toThrow();
  expect(distribution([4, 1, 3, 2])).toEqual({ n: 4, median: 2, p95: 4, p99: 4, max: 4 });
});

it("caps actual padded tensor sizes and maps uneven window groups back to documents", async () => {
  expect(partition([1, 4, 3, 2], 6)).toEqual([[1], [2, 3], [0]]);
  expect(() => partition([7], 6)).toThrow();
  const queue = batcher(
    async (feeds) => {
      const ids = feeds.input_ids!;
      return new Tensor("float32", Array.from(ids.data as BigInt64Array, Number), [...ids.dims, 1]);
    },
    4,
    6,
  );
  const values = [[9], [2, 3, 4, 5], [6, 7, 8], [0, 1]];
  const outputs = await Promise.all(values.map((v) => queue.submit({ input_ids: ids(...v) })));
  expect(outputs.map((v) => [...v])).toEqual(values);
  expect(queue.tokens.map((t) => t.padded)).toEqual([4, 6, 1]);
});

it("bounds worker resources, keeps GLiNER on CPU in a mixed pair and rejects unsafe run IDs", () => {
  const base = ["pair", "strict", "development", "32", "2", "1", "length", "2048"];
  const { lanes } = plan(base, 4);
  expect(lanes.map((l) => [l.model, l.device, l.batch])).toEqual([
    ["gliner", "cpu", 1],
    ["gliner", "cpu", 1],
    ["nym", "cuda", 32],
  ]);
  expect(() => plan(base.slice(0, -1))).toThrow();
  expect(() => plan(["nym", "cuda", "stress", "4", "2", "1"])).toThrow();
  expect(() => plan(["nym", "cpu", "final", "1", "1", "1"])).toThrow();
  expect(() => directory("../test")).toThrow();
  const inputs = Array.from({ length: 555 }, (_, i) => ({ input: "a".repeat(i % 7), index: i }));
  const parts = distribute(inputs, lanes);
  const order = (rows: typeof inputs) => rows.map((r) => r.index).sort((a, b) => a - b);
  expect(order(parts.slice(0, 2).flat())).toEqual(order(inputs));
  expect(order(parts[2]!)).toEqual(order(inputs));
});

it("preserves synthetic UTF-16 offsets and mixed stress groups", () => {
  const cases = stress();
  expect(cases.length).toBe(576);
  expect(new Set(cases.map((c) => c.id)).size).toBe(576);
  expect(digest(cases)).toBe("a6758971ef97ef1cf6672489ef6bc7290ca227ccd10dc8e5c0cab79eb28d5fd0");
  const adjacent = cases.find((c) => c.format === "adjacent")!;
  const gold = adjacent.gold[0]!;
  expect(adjacent.input.slice(gold.start, gold.end)).toBe("Anaïs Bąk");
});

it("excludes ambiguous score pairs and counts exposures even when net coverage is unchanged", () => {
  const span = { start: 1, end: 3, type: "person", detector: "person", score: 0.5 };
  const row = {
    index: 0,
    windows: [],
    ms: 2,
    feeds: "a",
    spans: [span, span],
    resolved: "r",
    output: "b",
    full: "c",
    gaps: ["a"],
  };
  const other = { ...row, spans: [{ ...span, score: 0.9 }], gaps: ["b"] };
  expect(uniqueScores([row], [other])).toEqual({ changed: 0, delta: null });
  expect(exposure([row], [other], 0.7)).toMatchObject({
    eligible: 1,
    exposed: 1,
    recovered: 1,
    documentsWithNewGaps: 1,
  });
});

it("spreads the longest inputs across workers even when every block begins with an outlier", () => {
  const inputs = Array.from({ length: 1024 }, (_, index) => ({
    index,
    input: index % 256 === 0 ? "longer" : "a",
  }));
  const { lanes } = plan(["nym", "cpu", "stress", "1", "4", "1", "global"], 4);
  const parts = distribute(inputs, lanes);
  expect(parts.map((part) => part.filter((row) => row.input === "longer").length)).toEqual([
    1, 1, 1, 1,
  ]);
  expect(parts.map((part) => part.length)).toEqual([256, 256, 256, 256]);
});

it("waits for acknowledged groups, including the last partial group", async () => {
  const flow = credits(2);
  await flow.acquire();
  await flow.acquire();
  let resumed = false;
  const next = flow.acquire().then(() => {
    resumed = true;
  });
  await Promise.resolve();
  expect(resumed).toBe(false);
  flow.release("ack");
  await next;
  expect(resumed).toBe(true);
  let drained = false;
  const done = flow.drain().then(() => {
    drained = true;
  });
  flow.release("ack");
  await Promise.resolve();
  expect(drained).toBe(false);
  flow.release("ack");
  await done;
  expect(drained).toBe(true);
  expect(() => flow.release("ack")).toThrow();
  const args = ["nym", "strict", "development", "64", "1", "2", "length", "2048"];
  expect(plan([...args, "2"], 2).lanes[0]!.pending).toBe(2);
  expect(() => plan([...args, "3"], 2)).toThrow();
  expect(() => plan(["nym", "cpu", ...args.slice(2), "2"], 2)).toThrow();
});

it("generates marked names next to each of the first three window joins", () => {
  const cases = corpus("boundary");
  expect(cases.length).toBe(2304);
  expect(digest(cases)).toBe("279d8a89af028308bead3af9da80272eaa35766052bedb688120cd1a8f669460");
  for (const cut of [222, 412, 602]) {
    const row = cases.find((example) => example.format === "name-" + cut)!;
    expect(row.input.slice(0, row.gold[0]!.start)).toBe(" log".repeat(cut - 1) + " ");
  }
});

it("batches only Nym when tuning the all-CPU pair", () => {
  const args = ["pair", "cpu", "development", "4", "4", "1", "global"];
  const { lanes } = plan(args, 4);
  expect(lanes.map((lane) => [lane.model, lane.batch])).toEqual([
    ["gliner", 1],
    ["gliner", 1],
    ["nym", 4],
    ["nym", 4],
  ]);
  expect(() => plan(["pair", "cpu", "sample", "4", "3", "1"], 4)).toThrow();
});

it("keeps the CPU reference unbatched and puts only Nym on CUDA in the presets", () => {
  const recipe = (model: string, backend: string) => plan(preset([model, backend, "pilot"]), 8);
  expect(recipe("nym", "strict").lanes).toMatchObject([
    { model: "nym", device: "cuda", batch: 64, tokenBudget: 2048, threads: 2, order: "length" },
  ]);
  const cpu = { options: recipe("pair", "cpu"), tf32Override: null };
  const gpu = { options: recipe("pair", "strict"), tf32Override: "0" };
  expect(gpu.options.lanes.map((lane) => [lane.model, lane.device, lane.batch])).toEqual([
    ["gliner", "cpu", 1],
    ["gliner", "cpu", 1],
    ["nym", "cuda", 16],
  ]);
  expect(checkBackends(cpu, gpu)).toBe("pair");
  expect(() => checkBackends(cpu, { ...gpu, tf32Override: null })).toThrow(/TF32/);
  expect(() => checkBackends(cpu, { ...gpu, options: recipe("nym", "strict") })).toThrow(/paired/);
  expect(() =>
    checkBackends({ ...cpu, options: plan(["pair", "cpu", "pilot", "2", "2", "1"], 8) }, gpu),
  ).toThrow(/batch one/);
  expect(() => preset(["gliner", "strict", "pilot"])).toThrow();
  expect(() => preset(["nym", "cuda", "pilot"])).toThrow();
  expect(() => recipe("pair", "strictly")).toThrow();
  expect(() => recipe("nym", "cpu").lanes.length).not.toThrow();
  expect(() => plan(preset(["nym", "strict", "validation"]), 8)).toThrow();
});

it("checks actual pipeline outputs again when a threshold crosses a score", async () => {
  const input = "Met Gabriela at lunch";
  const cases = [{ id: "floor", input, format: "message", gold: [] }];
  const pairs = (score: number) => [
    {
      gliner: { spans: null, ms: 0 },
      nym: { spans: [{ start: 4, end: 12, type: "person", detector: "person", score }], ms: 0 },
    },
  ];
  const data = { cases, cpu: pairs(0.851), gpu: pairs(0.849) };
  expect((await replayTrack(data, "nym", {})).match).toBe(true);
  expect((await replayTrack(data, "nym", { floor: 0.85 })).match).toBe(false);
  await expect(replayTrack(data, "union", {})).rejects.toThrow(/Invalid union replay/);
  await expect(replayTrack(data, "nym", { unknown: 1 })).rejects.toThrow(/Unknown parameter/);
});
