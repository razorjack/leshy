import { it, expect } from "vite-plus/test";
import { encodingProbes, readValue } from "../scripts/studies/encodings.ts";

it("round-trips marked values across transport representations", () => {
  const examples = encodingProbes();
  expect(examples).toHaveLength(3960);
  expect(new Set(examples.map((row) => row.id)).size).toBe(examples.length);
  for (const row of examples) {
    expect(readValue(row, row.input)).toEqual(row.value);
    expect(readValue(row, " " + row.input)).toBeUndefined();
    const span = row.gold[0];
    if (span)
      expect(row.input.slice(0, span.start) + row.input.slice(span.end)).toEqual(
        row.prefix + row.suffix,
      );
  }
});
