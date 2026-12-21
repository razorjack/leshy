import { expect, it } from "vite-plus/test";
import { budget, runDirectory, seal, tasks, unseal } from "../scripts/worker/plan.ts";
import { schedule } from "../scripts/worker/pool.ts";
import { examples, pairsFrom } from "../scripts/worker/work.ts";

it("bounds the explicit compute budget and keeps paths in the ignored workspace", () => {
  expect(budget(8, 4, 32)).toEqual({ workers: 8, threads: 4 });
  for (const [workers, threads] of [
    [16, 3],
    [0, 2],
    [1, 1.2],
    [NaN, 1],
    [1, -1],
  ] as const)
    expect(() => budget(workers, threads, 32)).toThrow();
  for (const name of ["", "../pilot", "/tmp", "a/b", "one two"])
    expect(() => runDirectory(name)).toThrow();
  expect(runDirectory("pilot-4")).toBe(".benchmark/workers/pilot-4");
});

it("partitions every input once and binds checkpoints to the run, index and contents", () => {
  const planned = tasks("race", 10111);
  const indices = planned.flatMap(({ start, end }) =>
    Array.from({ length: end - start }, (_, i) => start + i),
  );
  expect(indices).toEqual(Array.from({ length: 10111 }, (_, i) => i));
  const first = planned[0]!,
    next = planned[1]!;
  const record = seal("run", first, ["ok"]);
  expect(unseal("run", first, record)).toEqual(["ok"]);
  expect(() => unseal("run", next, record)).toThrow();
  expect(() => unseal("other", first, record)).toThrow();
  expect(() => unseal("run", first, { ...record, value: [] })).toThrow();
  expect(() => pairsFrom([{ pairs: [] }], 1)).toThrow();
});

it("samples all locales and formats and runs every historical adapter once", () => {
  const rows = examples("screen");
  expect(rows).toHaveLength(60);
  expect(new Set(rows.map((r) => r.locale + "/" + r.format)).size).toBe(60);
  const plans = tasks("screen", rows.length);
  expect(new Set(plans.map((t) => t.model)).size).toBe(12);
  expect(plans.every((t) => t.start === 0 && t.end === 60)).toBe(true);
  expect(examples("pilot")).toHaveLength(240);
  expect(examples("regression")).toHaveLength(600);
});

it("bounds concurrent work and drains other running lanes before propagating failure", async () => {
  let active = 0,
    peak = 0;
  const visited: number[] = [];
  await schedule([0, 1, 2, 3], 2, async (take) => {
    const i = take()!;
    active++;
    peak = Math.max(peak, active);
    await new Promise((resolve) => setTimeout(resolve, i === 0 ? 6 : 1));
    active--;
    visited.push(i);
  });
  expect(peak).toBe(2);
  expect(visited.sort((a, b) => a - b)).toEqual([0, 1, 2, 3]);
  const seen: number[] = [];
  await expect(
    schedule([0, 1, 2, 3], 2, async (take) => {
      const i = take()!;
      if (!i) throw Error("offline");
      await new Promise((resolve) => setTimeout(resolve, 5));
      seen.push(i);
    }),
  ).rejects.toThrow("offline");
  expect(seen).toEqual([1]);
});
