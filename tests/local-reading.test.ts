import { expect, it } from "vite-plus/test";
import { linesForReading, localReading } from "../scripts/studies/local-reading.ts";
import { supplement, type Reading } from "../scripts/studies/reading.ts";
import type { Span } from "../src/core/types.ts";

const person = (text: string, start = 0, score = 0.99): Span => ({
  text,
  start,
  end: start + text.length,
  score,
  type: "person",
  detector: "person",
  source: "semantic",
});
const policy: Reading = { support: "either", minimum: 0.8, unconditional: 0.98 };
it("projects complete words and leaves a reset and following punctuation outside", () => {
  const text = "\x1b[34mAna Cruz\x1b[0m »";
  const result = supplement(text, [], [person("Ana Cruz »")], policy);
  expect(result).toEqual([person("Ana Cruz", 5)]);
  expect(supplement(text, [], [person("Ana Cru")], policy)).toEqual([]);
});

it("retains raw evidence and covers only the missing part across a color reset", () => {
  const text = "\x1b[34mLars\x1b[0m Klein";
  const raw = [person("Lars", 5)];
  const projected = supplement(text, raw, [person("Lars Klein", 0, 0.83)], {
    support: "overlap",
    minimum: 0.8,
  });
  expect(projected).toEqual([...raw, person("Klein", 14, 0.83)]);
  expect(
    supplement(text, [], [person("Lars Klein", 0, 0.83)], { support: "overlap", minimum: 0.8 }),
  ).toEqual([]);
  expect(supplement("La\x1b[0mrs Klein", [], [person("Lars Klein")], policy)).toEqual([]);
});

it("bounds the number and length of supplemental reads and maps repeated lines independently", async () => {
  const input = "🚲\r\n" + "t".repeat(390) + " Ana Cruz\n" + "李 思\n".repeat(11);
  const lines = linesForReading(input);
  expect(lines).toHaveLength(8);
  const calls: string[] = [];
  const detect = localReading(async (text) => {
    calls.push(text);
    return text === "李 思" ? [person(text)] : [];
  }, policy);
  const hits = await detect(input);
  expect(calls).toEqual([input, ...Array<string>(8).fill("李 思")]);
  expect(hits.map((hit) => hit.start)).toEqual(lines.map((line) => line.start));
  for (const hit of hits) expect(input.slice(hit.start, hit.end)).toEqual(hit.text);
});
