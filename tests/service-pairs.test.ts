import { expect, it } from "vite-plus/test";
import { servicePairs } from "../scripts/studies/service-pairs.ts";

it("keeps the same values in different roles and marks both occurrences of a business", () => {
  const inputs = new Set<string>();
  for (const split of ["explore", "confirm"] as const) {
    const rows = servicePairs(split);
    expect(rows).toHaveLength(1470);
    expect(new Set(rows.map(({ id }) => id)).size).toBe(rows.length);
    expect(rows.filter(({ gold }) => gold.length === 0)).toHaveLength(180);
    for (const { id, input, gold, controls, format } of rows) {
      inputs.add(input);
      const marks = [...gold, ...controls].sort((a, b) => a.start - b.start);
      const variant = Number(id.split("/").at(-1));
      if (marks.length !== (variant < 4 ? 2 : 3)) throw new Error(id);
      if (format === "parties" && controls.length) throw new Error(id);
      let offset = 0;
      for (const { start, end } of marks) {
        if (offset > start || end > input.length || !input.slice(start, end).trim())
          throw new Error(id);
        offset = end;
      }
      if (variant !== 4 && variant !== 5) continue;
      const companies = gold.filter((mark) => mark.type === "org");
      const declaration = companies.pop()!;
      const name = input.slice(declaration.start, declaration.end);
      if (
        !companies.some(({ start, end }) => input.slice(start, end).toLowerCase() + " Ltd" === name)
      )
        throw new Error(id);
    }
  }
  expect(inputs.size).toBe(2940);
});
