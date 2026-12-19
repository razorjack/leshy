import { expect, it } from "vite-plus/test";
import {
  byParagraph,
  combinePredictions,
  compareParagraphs,
  paragraphCases,
  supportedPredictions,
} from "../scripts/studies/paragraphs.ts";

const company = { start: 0, end: 12, type: "org", detector: "org", score: 0.91 };

it("remaps offsets after surrogate pairs and consecutive blank lines without changing the predictions", async () => {
  const prefix = "📎 Note\n\n\n\n";
  const calls: string[] = [];
  const predictions = await byParagraph(prefix + "Golden South", async (input) => {
    calls.push(input);
    return input === "Golden South" ? [company] : [];
  });
  expect(calls).toEqual(["📎 Note", "Golden South"]);
  expect(predictions).toEqual([{ ...company, start: prefix.length, end: prefix.length + 12 }]);
  expect(company.start).toBe(0);
});

it("retains competing labels and takes the strongest score for the same prediction", () => {
  const other = { ...company, detector: "address", type: "address" };
  const later = { ...company, start: 16, end: 28 };
  expect(combinePredictions([later, { ...company, score: 0.72 }], [other, company])).toEqual([
    company,
    other,
    later,
  ]);
});

it("compares split inference with whole-input predictions before resolving the same document", async () => {
  const prefix = "Note\n\n";
  const row = {
    input: prefix + "Golden South",
    id: "org",
    format: "test",
    controls: [],
    gold: [{ start: prefix.length, end: prefix.length + 12, type: "org" }],
  };
  const whole = await compareParagraphs([row], async (input) =>
    input === row.input ? [{ ...company, ...row.gold[0]! }] : [],
  );
  expect(whole.whole.unsafe).toBe(0);
  expect(whole.split).toMatchObject({ lost: 12, newUnsafe: 1 });
  expect(whole.union.outputs).toBe(whole.whole.outputs);
  const parts = await compareParagraphs([row], async (input) =>
    input === "Golden South" ? [company] : [],
  );
  expect(parts.union).toMatchObject({ gained: 12, resolvedUnsafe: 1 });
  expect(parts.split.outputs).toBe(whole.whole.outputs);
});

it("uses the same words for controls and companies under different headings", () => {
  const cases = paragraphCases();
  expect(cases).toHaveLength(184);
  const values = (kind: string) =>
    new Set(
      cases
        .filter((row) => (row.gold[0]?.type ?? "") === kind)
        .map((row) => row.input.split("\n\n")[1]),
    );
  expect(values("org").size).toBe(20);
  expect(values("")).toEqual(values("org"));
});

it("requires overlapping evidence of the same type without truncating the prediction", () => {
  const inner = { ...company, start: 1, end: 3, score: 0.43 };
  expect(supportedPredictions([company], [inner])).toEqual([company]);
  expect(supportedPredictions([company], [{ ...inner, type: "person" }])).toEqual([]);
  expect(supportedPredictions([company], [{ ...inner, start: 12, end: 14 }])).toEqual([]);
});
