import { expect, it } from "vite-plus/test";
import { echoCases } from "../scripts/studies/echoes.ts";

it("keeps single-word collisions distinct from repeated trading names", () => {
  const inputs = new Set<string>();
  const ids = new Set<string>();
  for (const split of ["explore", "confirm"] as const) {
    const rows = echoCases(split);
    expect(rows).toHaveLength(13824);
    for (const row of rows) {
      inputs.add(row.input);
      ids.add(row.id);
      const { gold, controls, format } = row;
      const spans = [...gold, ...controls].sort((a, b) => a.start - b.start);
      if (row.input.includes("$") || spans.length !== (format === "alone" ? 1 : 2))
        throw new Error(row.id);
      let end = 0;
      const words = spans.map((span) => {
        if (span.start < end || span.end > row.input.length || span.start >= span.end)
          throw new Error(row.id);
        end = span.end;
        return row.input.slice(span.start, span.end).toLowerCase().replace(/ +/g, " ").split(" ");
      });
      if (format === "alone") {
        if (gold.length || words[0]!.length !== 2) throw new Error(row.id);
        continue;
      }
      const shared = words[0]!.filter((word) => words[1]!.includes(word)).length;
      if (
        shared !==
        ({ other: 0, prefix: 1, surname: 1, identical: 2, short: 2 } as Record<string, number>)[
          format
        ]
      )
        throw new Error(row.id);
      if (gold.length !== (shared === 2 ? 2 : 1)) throw new Error(row.id);
    }
  }
  expect(inputs.size).toBe(27648);
  expect(ids.size).toBe(inputs.size);
});
