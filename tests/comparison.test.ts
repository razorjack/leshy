import { expect, it } from "vite-plus/test";
import { comparisonCases } from "../scripts/comparison/corpus.ts";
import { corpus } from "../scripts/benchmark/corpus.ts";
import { debugCorpus } from "../scripts/benchmark/v1/debug.ts";
import { developmentCases, type Case } from "../scripts/climb/data.ts";
import { validationCases } from "../scripts/climb/validation.ts";
import { digest } from "../scripts/climb/score.ts";

it("keeps the independent corpus distinct from both campaigns and published examples", () => {
  const values = (rows: Case[]) =>
    rows.flatMap((row) =>
      row.gold.map(({ start, end }) =>
        row.input.slice(start, end).normalize("NFC").toLowerCase().replace(/ +/g, " "),
      ),
    );
  const prior = [
    ...corpus("calibration"),
    ...corpus("test"),
    ...debugCorpus(),
    ...developmentCases(),
    ...validationCases(),
  ];
  const previous = new Set(prior.map((row) => row.input));
  const marked = new Set(values(prior));
  const cases = comparisonCases();
  expect(cases).toHaveLength(2304);
  expect(values(cases)).toHaveLength(3840);
  expect(values(cases).filter((value) => marked.has(value))).toEqual([]);
  expect(new Set(cases.map((x) => x.id)).size).toBe(cases.length);
  expect(new Set(cases.map((x) => x.input)).size).toBe(cases.length);
  expect(cases.filter((x) => previous.has(x.input))).toEqual([]);
  expect(cases.filter((x) => x.gold.length === 0)).toHaveLength(576);
  for (const row of cases) {
    expect(!row.gold.length).toBe(row.format.startsWith("clean"));
    expect(row.input).not.toMatch(/\{\w+\}/);
    let end = 0;
    for (const g of row.gold) {
      expect(g.start >= end && g.end > g.start && g.end <= row.input.length).toBe(true);
      end = g.end;
    }
    if (["event", "patch", "envelope", "cleanEvent"].includes(row.format)) JSON.parse(row.input);
    if (row.format === "event") JSON.parse(JSON.parse(row.input).raw);
  }
  expect(digest(cases)).toBe(digest(comparisonCases()));
});
