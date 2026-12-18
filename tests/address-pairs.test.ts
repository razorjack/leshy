import { expect, it } from "vite-plus/test";
import { addressPairs } from "../scripts/studies/address-pairs.ts";

it("varies only Unicode composition and moves address boundaries with the text", () => {
  const inputs = new Set<string>();
  for (const [a, b] of addressPairs()) {
    if (
      a.input === b.input ||
      a.input.normalize("NFD") !== b.input ||
      b.input.normalize("NFC") !== a.input
    )
      throw new Error("Non-canonical pair " + a.id);
    for (const row of [a, b]) {
      const mark = row.gold[0]!;
      const value = row.input.slice(mark.start, mark.end);
      if (row.input.startsWith("{") && JSON.parse(row.input).address !== value)
        throw new Error("Unexpected address " + row.id);
      if (row.format.endsWith("/bare") && row.input !== "📦 " + value)
        throw new Error("Offset mismatch " + row.id);
      inputs.add(row.input);
    }
  }
  expect(inputs.size).toBe(12288);
});
