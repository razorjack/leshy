import { expect, it } from "vite-plus/test";
import { homonymCases } from "../scripts/studies/homonyms.ts";

it("keeps every spelling identical across three party fields and three control fields", () => {
  const inputs = new Set<string>();
  const ids = new Set<string>();
  for (const split of ["explore", "confirm"] as const) {
    const rows = homonymCases(split);
    expect(rows.length).toBe(7680);
    let value = "";
    for (const [index, row] of rows.entries()) {
      inputs.add(row.input);
      ids.add(row.id);
      if (row.input.includes("$") || row.gold.length !== Number(index % 6 >= 3))
        throw new Error(row.id);
      const { start, end } = row.gold[0] ?? row.controls[0]!;
      const text = row.input.slice(start, end).replaceAll("+", " ");
      if (!/^[a-z]+ {1,2}[a-z]+$/i.test(text)) throw new Error(row.id);
      if (index % 6 === 0) value = text;
      if (text !== value) throw new Error(row.id);
    }
  }
  expect(inputs.size).toBe(15360);
  expect(ids.size).toBe(inputs.size);
});
