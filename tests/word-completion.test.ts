import { expect, it } from "vite-plus/test";
import { resolveConfig } from "../src/core/config.ts";
import { filterSemantic } from "../src/core/detect/semanticNoise.ts";
import type { Span } from "../src/core/types.ts";

const { detectors } = resolveConfig();
const predictions = (input: string, ...values: [string, string][]) => {
  const spans = values.map(([text, type]): Span => {
    const start = input.indexOf(text);
    expect(start).toBeGreaterThanOrEqual(0);
    return {
      start,
      end: start + text.length,
      type,
      text,
      detector: type,
      source: "semantic",
      score: 0.93,
    };
  });
  const results = filterSemantic(spans, [], detectors, { input, recordSyntax: [], keyValues: [] });
  for (const result of results) expect(input.slice(result.start, result.end)).toEqual(result.text);
  return results.map((span) => span.text);
};

it.each([
  ["🪵 | Molly Davis |", "ly Davis", "Molly Davis"],
  ["[Molly Davis]", "Dav", "Davis"],
  ["(Jose\u0301 Santos)", "Jose", "Jose\u0301"],
  ["(Jose\u0301 Santos)", "Santo", "Santos"],
  ["(Max Size)", "Max Si", "Max Si"],
  ["(Grace Period)", "ace Period", "ace Period"],
  ["(Molly Davis_42)", "Molly Dav", "Molly Dav"],
  ["(buildMolly Davis)", "Molly Dav", "Molly Dav"],
])(
  "uses name evidence to decide whether to extend a partial prediction in %s",
  (input, match, text) => {
    expect(predictions(input, [match, "person"])).toEqual([text]);
  },
);

it("extends a company prediction only when the prefix is unclaimed", () => {
  expect(predictions("(Kirk Finance GmbH)", ["irk Finance GmbH", "org"])).toEqual([
    "Kirk Finance GmbH",
  ]);
  const input = "Fern, Kirk and Vale B.V.";
  expect(
    predictions(input, ["Fern", "person"], [", Kir", "address"], ["k and Vale B.V", "org"]),
  ).toEqual(["Fern", ", Kir", "k and Vale B.V"]);
});
