import { expect, it } from "vite-plus/test";
import { httpCases } from "../scripts/studies/http.ts";

it("keeps status and headers intact when inserting personal data or a session cookie", () => {
  const inputs = new Set<string>();
  const ids = new Set<string>();
  for (const split of ["explore", "confirm"] as const) {
    const rows = httpCases(split);
    expect(rows).toHaveLength(6720);
    for (let offset = 0; offset < rows.length; offset += 10) {
      const clean = rows[offset]!;
      if (clean.gold.length || !clean.id.endsWith("/clean")) throw new Error(clean.id);
      for (const row of rows.slice(offset, offset + 10)) {
        inputs.add(row.input);
        ids.add(row.id);
        if (row === clean) continue;
        const mark = row.gold[0];
        if (!mark || mark.start < 0 || mark.start >= mark.end || mark.end > row.input.length)
          throw new Error(row.id);
        const value = row.input.slice(mark.start, mark.end);
        if (
          clean.input.includes(value) ||
          row.input.indexOf(value) !== row.input.lastIndexOf(value)
        )
          throw new Error(row.id);
        if (row.controls.some((cell) => mark.start < cell.end && mark.end > cell.start))
          throw new Error(row.id);
        if (
          row.controls.reduce((n, cell) => n + cell.end - cell.start, value.length) !==
          row.input.length
        )
          throw new Error(row.id);
        for (const line of clean.input.split(/\r?\n/)) {
          if (!row.input.includes(line)) throw new Error(row.id);
        }
      }
    }
  }
  expect(inputs.size).toBe(13440);
  expect(ids.size).toBe(inputs.size);
});
