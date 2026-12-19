import { expect, it } from "vite-plus/test";
import { qualifiedCases } from "../scripts/studies/qualified.ts";

it("moves each argument without changing the qualified name, type or value", () => {
  const inputs = new Set<string>();
  const ids = new Set<string>();
  for (const split of ["explore", "confirm"] as const) {
    const cases = qualifiedCases(split);
    expect(cases.length).toBe(2040);
    for (const [index, row] of cases.entries()) {
      ids.add(row.id);
      inputs.add(row.input);
      const code = row.controls[0]!;
      if (!row.input.slice(code.start, code.end).includes("::") || row.input.includes("$"))
        throw new Error(row.id);
      if (index % 17 === 0) {
        expect(row.gold).toHaveLength(0);
        continue;
      }
      const mark = row.gold[0]!;
      if (mark.start < code.end || mark.end > row.input.length || mark.start >= mark.end)
        throw new Error(row.id);
      if ((index % 17) % 2 !== 0) continue;
      const first = cases[index - 1]!;
      if (first.gold[0]!.type !== mark.type || row.input.replace("id: 42, ", "") !== first.input)
        throw new Error(row.id);
    }
  }
  expect(inputs.size).toBe(4080);
  expect(ids.size).toBe(inputs.size);
});
