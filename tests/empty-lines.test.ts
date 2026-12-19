import { expect, it } from "vite-plus/test";
import {
  continuationValues,
  emptyLines,
  preservedContinuations,
} from "../scripts/studies/empty-lines.ts";

it("keeps the marked child identical across parent operators, indentation and quote forms", () => {
  const seen = new Set<string>();
  for (const split of ["development", "transfer"] as const) {
    const values = new Map<string, Set<string>>();
    const rows = emptyLines(split);
    expect(rows).toHaveLength(11520);
    expect(rows.filter((row) => row.gold.length === 0)).toHaveLength(3456);
    for (const { input, id, gold, controls } of rows) {
      if (seen.has(input)) throw Error(id);
      seen.add(input);
      if (!gold.length) continue;
      const field = id.split("/")[2]!;
      const group = values.get(field) ?? new Set<string>();
      const { start, end } = gold[0]!;
      group.add(input.slice(start, end));
      if (
        controls[0]!.end !== start ||
        controls[1]!.start !== end ||
        !input.slice(end).endsWith("seq=17")
      )
        throw Error(id);
      values.set(field, group);
    }
    expect(values.size).toBe(14);
    expect([...values.values()].every((group) => group.size === 1)).toBe(true);
  }
});

it("marks the full continuation when a field-like value is itself sensitive", () => {
  const rows = [...continuationValues(), ...preservedContinuations()];
  expect(rows).toHaveLength(768);
  expect(new Set(rows.map(({ input }) => input)).size).toBe(768);
  for (const { input, gold, id } of rows) {
    const { start, end } = gold[0]!;
    if (!/^[a-z_]+[:=].+$/u.test(input.slice(start, end)) || input.slice(end) !== "\nseq=17")
      throw Error(id);
  }
});
