import { expect, it } from "vite-plus/test";
import { readingCases } from "../scripts/studies/readings.ts";

it("keeps measurement words identical to the display names and company aliases", () => {
  const inputs = new Set<string>();
  for (const split of ["explore", "confirm"] as const) {
    const rows = readingCases(split);
    expect(rows).toHaveLength(768);
    expect(new Set(rows.map(({ id }) => id)).size).toBe(rows.length);
    for (const [index, row] of rows.entries()) {
      inputs.add(row.input);
      const reference = rows[index - (index % 8)]!;
      const label = reference.controls[0]!;
      const heading = row.input.slice(label.start, label.end);
      if (heading !== reference.input.slice(label.start, label.end)) throw new Error(row.id);
      if (index % 8 < 3) {
        expect(row.controls).toEqual([label]);
        for (const mark of row.gold) expect(mark.start).toBeGreaterThan(label.end);
      } else {
        expect(row.controls).toEqual([]);
        expect(row.gold[0]).toMatchObject(label);
        const repeat = row.gold[1];
        if (repeat)
          expect(row.input.slice(repeat.start, repeat.end).toLowerCase()).toMatch(
            new RegExp("^" + heading.toLowerCase() + "( Ltd)?$", "i"),
          );
      }
    }
  }
  expect(inputs.size).toBe(1536);
});
