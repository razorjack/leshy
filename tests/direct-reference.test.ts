import { expect, it } from "vite-plus/test";
import { directDistractors, directReferences } from "../scripts/studies/direct-reference.ts";
import type { PrecisionCase } from "../scripts/studies/precision.ts";

const check = (rows: PrecisionCase[], size: number) => {
  expect(new Set(rows.map(({ input }) => input)).size).toBe(size);
  expect(new Set(rows.map(({ id }) => id)).size).toBe(size);
  for (const { id, input, gold, controls } of rows) {
    const [, , , , , first, arm] = id.split("/");
    const marks = [...gold, ...controls].sort((a, b) => a.start - b.start);
    const values = marks.map(({ start, end }) => input.slice(start, end));
    if (marks.length !== 2 || marks[0]!.end > marks[1]!.start) throw new Error(id);
    if (first === "0") values.reverse();
    const [full, word] = values;
    if (!full || !word || !input.includes('full_name="' + full + '"')) throw new Error(id);
    if (full.split(" ").includes(word) !== (arm === "0")) throw new Error(id);
  }
};

it("isolates matching and unrelated references in both orders", () => {
  for (const split of ["explore", "transfer"] as const) {
    const rows = directReferences(split);
    check(rows, 9216);
    expect(rows.filter(({ gold }) => gold.length === 2)).toHaveLength(4608);
  }
});

it("swaps the declared name without changing the technical phrase", () => {
  const ordinary = directDistractors();
  const swapped = directDistractors(true);
  check(ordinary, 288);
  check(swapped, 288);
  const omit = (row: PrecisionCase) => row.input.replace(/full_name="[^"]+"/, "");
  expect(ordinary.map(omit)).toEqual(swapped.map(omit));
});
