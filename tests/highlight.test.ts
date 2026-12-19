import { expect, it } from "vite-plus/test";
import { highlightCases } from "../scripts/studies/highlight.ts";

it("keeps all sensitive values contiguous in the mixed terminal study", () => {
  const ids = new Set<string>();
  const cases = highlightCases();
  for (const row of cases) {
    ids.add(row.id);
    if (row.input.split("\x1b").length !== 3) throw new Error(row.id);
    for (const { start, end } of [...row.gold, ...row.controls]) {
      if (start < 0 || end <= start || end > row.input.length) throw new Error(row.id);
    }
    for (const { start, end } of row.gold) {
      if (row.input.slice(start, end).includes("\x1b")) throw new Error(row.id);
    }
  }
  expect(cases).toHaveLength(12288);
  expect(ids.size).toBe(cases.length);
});
