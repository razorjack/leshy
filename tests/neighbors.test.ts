import { expect, it } from "vite-plus/test";
import { neighborProbes } from "../scripts/studies/neighbors.ts";

it("swaps a neighboring value without changing the marked value or the layout", () => {
  const examples = neighborProbes();
  expect(examples).toHaveLength(6144);
  expect(new Set(examples.map(({ id }) => id)).size).toBe(examples.length);
  for (let i = 0; i < examples.length; i += 4) {
    const group = examples.slice(i, i + 4);
    const values = group.map(({ input, gold }) =>
      Object.fromEntries(gold.map(({ type, start, end }) => [type, input.slice(start, end)])),
    );
    const both = values[0]!;
    expect(both.person).toBeTruthy();
    expect(both.org).toBeTruthy();
    expect(values.slice(1)).toEqual([{ person: both.person }, { org: both.org }, {}]);
    for (const { input } of group)
      if (input.startsWith("{")) expect(JSON.parse(input)).toBeTruthy();
  }
});
