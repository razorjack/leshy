import { expect, it } from "vite-plus/test";
import { resolveConfig } from "../src/core/config.ts";
import { separateNames } from "../src/core/detect/nameLists.ts";
import { scrub } from "../src/core/engine.ts";
import type { Span } from "../src/core/types.ts";

const names = ["Álvaro Núñez", "Élodie Hervé", "Kārlis Balodis"];
const span = (text: string, start = 0, score = 0.91): Span => ({
  text,
  start,
  end: start + text.length,
  score,
  source: "semantic",
  detector: "person",
  type: "person",
});

const predictions = (input: string) =>
  names.map((text, i) => span(text, input.indexOf(text), i === 1 ? 0.12 : 0.91));

it("retains a weak middle name after accepting the group and keeps list punctuation", async () => {
  for (const separator of [" / ", " - ", " · "]) {
    const input = names.join(separator);
    const result = await scrub(input, {
      config: resolveConfig(),
      semantic: async () => predictions(input),
    });
    expect(result.output).toBe(["Lucy Hahn", "Brooke Blanda", "Micah Koepp"].join(separator));
    expect(
      result.replacements.map(({ sourceStart, sourceEnd }) => input.slice(sourceStart, sourceEnd)),
    ).toEqual(names);
  }
});

it("requires a separate full prediction per person and no hit on a separator", () => {
  const input = names.join(" / ");
  const list = span(input);
  const hits = predictions(input);
  for (const entries of [
    hits.slice(1),
    [...hits, span(input)],
    [...hits, span("/", input.indexOf("/"))],
    [hits[0]!, span("Élodie", hits[1]!.start), hits[2]!],
  ])
    expect(separateNames(input, [list], entries, [])).toEqual([list]);

  for (const fixed of [
    { ...list, type: "address" as const },
    { ...list, source: "key-context" as const },
    { ...list, validated: true },
    { ...list, name: { of: input, part: "first" as const } },
  ])
    expect(separateNames(input, [fixed], hits, [])).toEqual([fixed]);
  expect(separateNames(input, [list], hits, [names[1]!])).toEqual([list]);
});

it("preserves a single address and a compound name with mixed separators", async () => {
  const input = "Flat 77 / Maple Road / York";
  const parts = input.split(" / ").map((text) => ({
    ...span(text, input.indexOf(text)),
    type: "address" as const,
    detector: "address",
  }));
  const result = await scrub(input, { config: resolveConfig(), semantic: async () => parts });
  expect(result.replacements).toMatchObject([
    { sourceStart: 0, sourceEnd: input.length, type: "address" },
  ]);
  const mixed = names.join(" / ").replace(" / ", " - ");
  expect(separateNames(mixed, [span(mixed)], predictions(mixed), [])).toEqual([span(mixed)]);
});

it("leaves names together inside a single compound value", () => {
  const value = names.join(" / ");
  for (const [prefix, suffix] of [
    ['account_name="', '"'],
    ["Client: ", " LLP"],
    ["company=\r\n", ""],
    ["address:   \n", ""],
    ["", " Avenue"],
  ] as const) {
    const input = prefix + value + suffix;
    const merged = span(value, prefix.length);
    expect(separateNames(input, [merged], predictions(input), [])).toEqual([merged]);
  }
  const input = "Attendees\r\n" + value + "\r\nmeeting ended";
  const merged = span(value, input.indexOf(value));
  expect(separateNames(input, [merged], predictions(input), [])).toEqual(predictions(input));
});
