import { expect, it } from "vite-plus/test";
import { precisionCases } from "../scripts/studies/precision.ts";

it("keeps matched comparisons aligned and confirmation messages disjoint", () => {
  const inputs = new Set<string>();
  const ids = new Set<string>();
  for (const split of ["explore", "confirm"] as const) {
    const rows = precisionCases(split);
    expect(rows.length).toBe(51840);
    for (let offset = 0; offset < rows.length; offset += 5) {
      const templates = new Set<string>();
      const signatures = [];
      for (const row of rows.slice(offset, offset + 5)) {
        inputs.add(row.input);
        ids.add(row.id);
        const spans = [...row.gold, ...row.controls].sort((a, b) => b.start - a.start);
        let text = row.input;
        for (const { start, end } of spans) {
          if (start < 0 || start >= end || end > text.length) throw new Error(row.id);
          text = text.slice(0, start) + "@" + text.slice(end);
        }
        templates.add(text);
        signatures.push(
          row.gold
            .map((mark) => mark.type)
            .sort()
            .join("+"),
        );
        if (row.input.startsWith("{")) JSON.parse(row.input);
      }
      if (templates.size !== 1 || signatures.join(",") !== "org+person,person,org,,org")
        throw new Error("Unpaired cases at " + offset);
    }
  }
  expect(inputs.size).toBe(103680);
  expect(ids.size).toBe(inputs.size);
});
