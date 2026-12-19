import { expect, it } from "vite-plus/test";
import { headingCases } from "../scripts/studies/headings.ts";

it("moves the same diagnostic field immediately under the heading or after a counter", () => {
  const inputs = new Set<string>();
  for (const split of ["explore", "confirm"] as const) {
    const rows = headingCases(split);
    const first = headingCases(split, "first");
    const second = headingCases(split, "second");
    expect(rows).toHaveLength(4096);
    for (const [index, row] of rows.entries()) {
      inputs.add(row.input);
      const n = Math.floor(index / 2);
      const other = index % 2 ? first[n]! : second[n]!;
      const [heading, a, b] = row.input.split(/\r?\n/);
      if ([heading, b, a].join("\n") !== other.input.replaceAll("\r", "")) throw new Error(row.id);
      if (row.gold.length !== other.gold.length) throw new Error(row.id);
      const mark = row.gold[0],
        moved = other.gold[0];
      if (!mark || !moved) continue;
      const text = row.input.slice(mark.start, mark.end);
      if (!text || text !== other.input.slice(moved.start, moved.end)) throw new Error(row.id);
      if (row.controls.some(({ start, end }) => mark.start < end && mark.end > start))
        throw new Error(row.id);
    }
  }
  expect(inputs.size).toBe(8192);
});
