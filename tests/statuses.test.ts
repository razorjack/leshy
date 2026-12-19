import { expect, it } from "vite-plus/test";
import { statusCases } from "../scripts/studies/statuses.ts";

it("keeps status controls aligned with people and companies in distinct messages", () => {
  const texts = new Set<string>();
  const identifiers = new Set<string>();
  for (const split of ["explore", "confirm"] as const) {
    const rows = statusCases(split);
    expect(rows.length).toBe(10800);
    for (let i = 0; i < rows.length; i += 5) {
      const examples = rows.slice(i, i + 5);
      const clean = examples[0]!;
      const { start, end } = clean.controls[0]!;
      const phrase = clean.input.slice(start, end);
      const person = examples[1]!;
      const name = person.input.slice(start, person.gold[0]!.end);
      if (!phrase || !name || phrase === name) throw new Error(clean.id);
      const expected = [[], [name], [phrase + " GmbH"], [name], [phrase + " GmbH", name]];
      for (const [variant, row] of examples.entries()) {
        texts.add(row.input);
        identifiers.add(row.id);
        const names = row.gold.map((mark) => row.input.slice(mark.start, mark.end));
        if (names.join("|") !== expected[variant]!.join("|")) throw new Error(row.id);
        if (variant === 3 && row.input.slice(start, end) !== phrase) throw new Error(row.id);
      }
    }
  }
  expect(texts.size).toBe(21600);
  expect(identifiers.size).toBe(texts.size);
});

it("changes only status wording in the lexical transfer probes", () => {
  const original = new Map(statusCases("explore").map((row) => [row.id, row]));
  const changed = statusCases("reworded");
  const layouts = new Set<string>();
  for (const row of changed) {
    const prior = original.get(row.id.replace("reworded", "explore"))!;
    if (prior.input === row.input) throw new Error(row.id);
    const shape = (example: typeof row) => {
      const { start, end } = example.controls[0] ?? example.gold[0]!;
      return example.input.slice(0, start) + "##" + example.input.slice(end);
    };
    if (shape(row) !== shape(prior)) throw new Error(row.id);
    layouts.add(row.input);
  }
  expect(layouts.size).toBe(8640);
});
