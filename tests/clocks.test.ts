import { expect, it } from "vite-plus/test";
import { clockCases } from "../scripts/studies/clocks.ts";

it("keeps the same identities and messages when adding a timestamp and color", () => {
  for (const split of ["explore", "confirm"] as const) {
    const rows = clockCases(split);
    const plain = clockCases(split, "plain");
    const ids = new Set<string>();
    const inputs = new Set<string>();
    expect(rows).toHaveLength(6048);
    for (const [i, row] of rows.entries()) {
      ids.add(row.id);
      inputs.add(row.input);
      const ref = plain[Math.floor(i / 24) * 6 + (i % 6)]!;
      const visible = row.input
        .replace(/^\[?\d\d:\d\d(?::\d\d)?\]? /, "")
        .replace("\x1b[33m", "")
        .replace("\x1b[0m", "");
      if (visible !== ref.input || ref.gold.length !== row.gold.length) throw new Error(row.id);
      for (const [n, { start, end }] of row.gold.entries()) {
        const match = ref.gold[n]!;
        if (
          start < 0 ||
          end <= start ||
          row.input.slice(start, end) !== ref.input.slice(match.start, match.end)
        )
          throw new Error(row.id);
        if (row.controls.some((c) => start < c.end && end > c.start)) throw new Error(row.id);
      }
    }
    expect(ids.size).toBe(rows.length);
    expect(inputs.size).toBe(rows.length);
  }
});
