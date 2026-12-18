import { expect, it } from "vite-plus/test";
import { repeatedPairs, transfer, union } from "../scripts/studies/repeated-rows.ts";
import type { Prediction } from "../scripts/climb/evaluate.ts";

it("moves predictions with their original rows in both directions", () => {
  const [short, long] = repeatedPairs(1).next().value!;
  const rows: Prediction[] = short.gold.map(({ start, end }) => ({
    start,
    end,
    type: "person",
    detector: "person",
    score: 0.7,
  }));
  const moved = transfer(short.input, long.input, rows);
  expect(moved.map(({ start, end }) => long.input.slice(start, end))).toEqual(
    rows.map(({ start, end }) => short.input.slice(start, end)),
  );
  expect(transfer(long.input, short.input, moved)).toEqual(rows);
  expect(moved[0]!.start).toBe(long.gold.at(-1)!.start);
  expect(moved.at(-1)!.start).toBe(long.gold[0]!.start);
  expect(union(rows, [{ ...rows[0]!, score: 0.95 }])).toEqual([
    { ...rows[0]!, score: 0.95 },
    ...rows.slice(1),
  ]);
});

it("keeps all four interior rows and their sensitive values identical", () => {
  for (const [a, b] of repeatedPairs(2)) {
    expect(a.input.split("\n").slice(1, 5)).toEqual(b.input.split("\n").slice(1, 5));
    expect(a.input.split("\n")[0]).toBe(b.input.split("\n")[5]);
    expect(a.gold.map(({ start, end }) => a.input.slice(start, end))).toEqual(
      b.gold.map(({ start, end }) => b.input.slice(start, end)),
    );
  }
});
