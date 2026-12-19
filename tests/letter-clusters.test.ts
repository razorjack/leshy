import { expect, it } from "vite-plus/test";
import { resolveConfig } from "../src/core/config.ts";
import { detect, scrub } from "../src/core/engine.ts";
import type { Span } from "../src/core/types.ts";

const person = (input: string, start: number, end: number): Span => ({
  start,
  end,
  type: "person",
  detector: "person",
  source: "semantic",
  score: 0.91,
  text: input.slice(start, end),
});

it("keeps a Tamil name fragment before a colon and covers the vowel mark", async () => {
  const input = "[11:05] கவிதா: ready.";
  const start = input.indexOf("த");
  const context = {
    config: resolveConfig(),
    semantic: async () => [person(input, start, start + 1)],
  };
  const out = await scrub(input, context);
  expect(out.replacements.map((x) => input.slice(x.sourceStart, x.sourceEnd))).toEqual(["தா"]);
  expect(out.output.slice(out.replacements[0]!.end)).toBe(": ready.");
});

it("joins predictions meeting inside a consonant cluster and preserves adjacent characters", async () => {
  const input = "Waiting for मिश्रा to respond.";
  const start = input.indexOf("मि");
  const semantic = async () => [
    person(input, start, start + 1),
    person(input, start + 2, start + 3),
    person(input, start + 4, start + 6),
  ];
  const result = await detect(input, { config: resolveConfig(), semantic });
  expect(result.map((s) => s.text)).toEqual(["मि", "श्रा"]);
  const revised = await detect(input, { config: resolveConfig({}, { keep: ["श्रा"] }), semantic });
  expect(revised.map((s) => s.text)).toEqual(["मि"]);
});

it("does not promote a bare mark to a letter, or let a person span absorb markup", async () => {
  const input = "const x = ঘোষ.run();";
  const mark = input.indexOf("ো");
  const result = await detect(input, {
    config: resolveConfig(),
    semantic: async () => [person(input, mark, mark + 1)],
  });
  expect(result).toHaveLength(0);
});

it("completes both sides of a partial cluster and preserves an explicit keep", async () => {
  const input = "Hi 👋 श्रा and e\u0301.";
  const start = input.indexOf("र");
  const end = input.indexOf("e");
  const semantic = async () => [person(input, start, start + 1), person(input, end, end + 1)];
  const result = await detect(input, { config: resolveConfig(), semantic });
  expect(result.map((s) => s.text)).toEqual(["श्रा", "e\u0301"]);
  const kept = await detect(input, { config: resolveConfig({}, { keep: ["e"] }), semantic });
  expect(kept.map((s) => s.text)).toEqual(["श्रा"]);
});

it("completes a decomposed Hangul syllable even without combining marks", async () => {
  const decomposed = "한".normalize("NFD");
  const input = "Hello " + decomposed + "!";
  const start = input.indexOf(decomposed);
  const semantic = async () => [person(input, start, start + 1)];
  const spans = await detect(input, { config: resolveConfig(), semantic });
  expect(spans.map((span) => span.text)).toEqual([decomposed]);
});
