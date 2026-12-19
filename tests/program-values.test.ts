import { expect, it } from "vite-plus/test";
import { programValues } from "../scripts/studies/program-values.ts";
import { diagnosticText } from "../src/core/detect/diagnosticText.ts";
import { intersects } from "../src/core/detect/ranges.ts";

it("keeps all variable name positions outside the fixed diagnostic text", () => {
  const cases = programValues();
  expect(new Set(cases.map((row) => row.input)).size).toBe(2304);
  let literalMatches = 0;
  for (const row of cases) {
    const fixed = diagnosticText(row.input);
    for (const name of row.gold) {
      if (intersects(fixed, name)) throw new Error(row.id);
      const value = row.input.slice(name.start, name.end);
      if (fixed.some((span) => row.input.slice(span.start, span.end).includes(value)))
        literalMatches++;
    }
  }
  expect(literalMatches).toBe(36);
});
