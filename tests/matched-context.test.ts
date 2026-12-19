import { expect, it } from "vite-plus/test";
import { contextTargets, suffixes } from "../scripts/studies/matched-context.ts";

it("keeps the marked phrase separate from every suffix word", () => {
  const targets = contextTargets();
  expect(new Set(targets.map(({ input }) => input)).size).toBe(1536);
  expect(new Set(targets.map(({ id }) => id)).size).toBe(1536);
  expect(new Set(suffixes).size).toBe(32);
  expect(new Set(suffixes.map((s) => s.length)).size).toBe(1);
  const words = new Set(suffixes.join(" ").toLowerCase().split(/\W+/));
  for (const { input, id, start, end } of targets) {
    const phrase = input.slice(start, end);
    if (
      !phrase ||
      phrase
        .toLowerCase()
        .split(/\W+/)
        .some((word) => words.has(word))
    )
      throw new Error(id + " " + phrase);
  }
});
