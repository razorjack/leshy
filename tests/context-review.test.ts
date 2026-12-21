import { expect, it } from "vite-plus/test";
import { reviewWords } from "../scripts/studies/context-review.ts";

it("requires agreement at an uncovered offset and excludes SGR parameters", () => {
  const text = "\x1b[34mAnne Hall\x1b[0m";
  const flags = reviewWords(
    text,
    [[6, 7]],
    [
      [0, 8],
      [10, 14],
    ],
    [
      [8, 14],
      [14, text.length],
    ],
  );
  expect(flags.line).toEqual([
    [5, 7],
    [10, 11, 12, 13],
  ]);
  expect(flags.nearby).toEqual([[8], [10, 11, 12, 13]]);
  expect(flags.either).toEqual([
    [5, 7, 8],
    [10, 11, 12, 13],
  ]);
  expect(flags.both).toEqual([[10, 11, 12, 13]]);
});

it("does not count agreement on disjoint parts of one word or existing coverage", () => {
  const flags = reviewWords(
    "ABC123",
    [[0, 2]],
    [[0, 4]],
    [
      [0, 2],
      [4, 6],
    ],
  );
  expect(flags.both).toEqual([]);
  expect(flags.either).toEqual([[2, 3, 4, 5]]);
});
