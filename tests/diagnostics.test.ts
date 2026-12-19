import { expect, it } from "vite-plus/test";
import { diagnosticCases } from "../scripts/studies/diagnostics.ts";

it("keeps each diagnostic intact across placements and both splits disjoint", () => {
  const inputs = new Set<string>();
  const ids = new Set<string>();
  for (const split of ["explore", "confirm"] as const) {
    const cases = diagnosticCases(split);
    expect(cases.length).toBe(9216);
    for (let offset = 0; offset < cases.length; offset += 6) {
      const clean = cases[offset]!.input;
      const marks = [];
      for (const row of cases.slice(offset, offset + 6)) {
        ids.add(row.id);
        inputs.add(row.input);
        const [frame] = row.controls;
        if (
          !frame ||
          row.controls.length !== 1 ||
          row.input.slice(frame.start, frame.end) !== clean
        )
          throw new Error(row.id);
        for (const { start, end } of row.gold) {
          if (
            start < 0 ||
            start >= end ||
            end > row.input.length ||
            (start < frame.end && end > frame.start)
          )
            throw new Error(row.id);
        }
        marks.push(
          row.gold
            .map((mark) => mark.type)
            .sort()
            .join("+"),
        );
      }
      if (marks.join(",") !== ",person,person,person,org,org+person") throw new Error(clean);
    }
  }
  expect(inputs.size).toBe(18432);
  expect(ids.size).toBe(inputs.size);
});
