import { expect, it } from "vite-plus/test";
import { adjacentCases, addFirst } from "../scripts/studies/adjacent-additions.ts";
import { exactPrediction, relation } from "../scripts/studies/addition-score.ts";
import { guess, missingWord } from "../scripts/studies/template-observer.ts";

it("tests the repeated surname independently from a newly supplied nonoverlapping name", async () => {
  const rows = adjacentCases();
  for (const [index, loss] of [true, true, false, false].entries()) {
    const row = rows.find((r) => r.id === "3/" + index + "/Judith Nyland/Stone")!;
    const entries = [exactPrediction(row.gold[1]!)!];
    expect(relation(row.gold[0]!, entries)).toBe("disjoint");
    const result = await addFirst(row, entries);
    expect(result.full).toBe(loss);
    expect(result.effect.remoteLetter).toBe(loss);
  }
});
it("places three names at distinct source offsets in each constructed document", () => {
  for (const panel of ["names", "handles", "fresh"]) {
    const rows = adjacentCases(panel);
    expect(new Set(rows.map((r) => r.input)).size).toBe(768);
    for (const row of rows) {
      const parts = row.gold.map((m) => row.input.slice(m.start, m.end));
      if (parts.join("/") !== [...row.id.split("/").slice(2), row.id.split("/")[3]].join("/"))
        throw Error(row.id);
    }
  }
});
it("limits the observer to exported tokens and the specified knowledge", () => {
  const choices = ["Line", "Long"];
  const template = "illegal line count -- @";
  expect(guess("illegal dale count -- abc", choices, template)).toBe("Line");
  expect(guess("illegal dale count -- abc", choices)).toBeUndefined();
  expect(guess("illegal line count -- abc", choices, template)).toBe("Long");
  expect(guess("illegal line count -- abc", choices, "line long")).toBeUndefined();
  expect(missingWord("illegal dale count -- abc", template)).toBe("Line");
  expect(missingWord("illegal abc", template)).toBeUndefined();
});
