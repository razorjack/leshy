import { expect, it } from "vite-plus/test";
import { terminalCases } from "../scripts/studies/terminal.ts";

it("keeps visible values identical across terminal styles and excludes control bytes from marks", () => {
  const inputs = new Set<string>();
  const ids = new Set<string>();
  for (const split of ["explore", "confirm"] as const) {
    const rows = terminalCases(split);
    expect(rows).toHaveLength(6240);
    for (const [index, row] of rows.entries()) {
      inputs.add(row.input);
      ids.add(row.id);
      const plain = rows[index - (index % 5)]!;
      const visible = row.input
        .split("\x1b")
        .map((part, i) => (i ? part.replace(/^\[[\d;]*m/, "") : part))
        .join("");
      if (plain.input !== visible) throw new Error(row.id);
      const marks = row.gold.map(({ start, end }) => row.input.slice(start, end));
      const first = plain.gold[0];
      const expected = first ? plain.input.slice(first.start, first.end) : "";
      if (marks.join("") !== expected || marks.some((part) => !part || part.includes("\x1b")))
        throw new Error(row.id);
      const ranges = [...row.gold, ...row.controls].sort((a, b) => a.start - b.start);
      let cursor = 0;
      for (const range of ranges) {
        if (range.start !== cursor || range.end <= cursor) throw new Error(row.id);
        cursor = range.end;
      }
      if (cursor !== row.input.length) throw new Error(row.id);
    }
  }
  expect(inputs.size).toBe(12480);
  expect(ids.size).toBe(inputs.size);
});
