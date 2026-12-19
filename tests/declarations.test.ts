import { expect, it } from "vite-plus/test";
import { declarationCases } from "../scripts/studies/declarations.ts";

it("marks runtime values separately from declarations and field numbers", () => {
  const inputs = new Set<string>();
  const ids = new Set<string>();
  for (const split of ["explore", "confirm"] as const) {
    const rows = declarationCases(split);
    expect(rows.length).toBe(3240);
    expect(rows.filter((row) => row.gold.length === 0)).toHaveLength(864);
    for (const row of rows) {
      inputs.add(row.input);
      ids.add(row.id);
      if (/\$(?:body|v|k)/.test(row.input)) throw new Error(row.id);
      const mark = row.gold[0];
      if (!mark) continue;
      const text = row.input.slice(mark.start, mark.end);
      if (!text || mark.start < 0 || mark.end > row.input.length) throw new Error(row.id);
      if (
        !/["']/.test(row.input[mark.start - 1]!) ||
        row.input[mark.start - 1] !== row.input[mark.end]
      )
        throw new Error(row.id);
      if (row.controls.some(({ start, end }) => start < mark.end && end > mark.start))
        throw new Error(row.id);
    }
  }
  expect(inputs.size).toBe(6480);
  expect(ids.size).toBe(inputs.size);
});
