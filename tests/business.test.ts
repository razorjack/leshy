import { expect, it } from "vite-plus/test";
import { businessCases } from "../scripts/studies/business.ts";

it("marks complete legal names including punctuation separately from units and codes", () => {
  const inputs = new Set<string>();
  const ids = new Set<string>();
  for (const split of ["explore", "confirm"] as const) {
    const cases = businessCases(split);
    expect(cases.length).toBe(7056);
    expect(cases.filter((row) => row.controls.length)).toHaveLength(144);
    for (const row of cases) {
      ids.add(row.id);
      inputs.add(row.input);
      const target = row.gold[0] ?? row.controls[0]!;
      if (target.start < 0 || target.start >= target.end || target.end > row.input.length)
        throw new Error(row.id);
      const name = row.input.slice(target.start, target.end);
      if (row.gold.length && (!name.includes(" ") || name !== name.trim())) throw new Error(row.id);
      if (row.input.includes("$")) throw new Error(row.id);
      if (row.format === "escaped" || row.format === "encoded") {
        const value = JSON.parse(row.input.split("\n")[1]!);
        const inner = JSON.parse(value.body ?? value.log);
        if ((inner.topic ?? inner.target) !== name) throw new Error(row.id);
      }
    }
  }
  expect(inputs.size).toBe(14112);
  expect(ids.size).toBe(inputs.size);
});
