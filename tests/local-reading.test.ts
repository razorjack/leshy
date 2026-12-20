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

it("keeps all possible line supplements when the raw evidence is still unknown", async () => {
  const { possibleAddition } = await import("../scripts/studies/line-controls.ts");
  for (const text of ["Zzqa Tobl", "Ana Cruz", "李 思", "Cloud Agent", "Aa", "x z"]) {
    for (const score of [0.79, 0.8, 0.97, 0.98]) {
      const line = [person(text, 0, score)];
      const raw = [person(text.split(" ")[0]!)];
      for (const input of ["", "\x1b[34m"]) {
        const source = input + text;
        const matching = raw.map((r) => person(r.text, input.length));
        if (possibleAddition(source, line)) continue;
        expect(supplement(source, matching, line, policy)).toEqual(matching);
        expect(supplement(source, [], line, policy)).toEqual([]);
      }
    }
  }
  expect(possibleAddition("Zzqa Tobl", [person("Zzqa Tobl", 0, 0.8)])).toBe(true);
  expect(possibleAddition("Ana Cruz", [person("Ana Cruz", 0, 0.79)])).toBe(false);
});

it("distinguishes preserved boundaries, expansion, new splits and lost characters", async () => {
  const { compareMappings } = await import("../scripts/studies/line-mappings.ts");
  const mapping = (sourceStart: number, sourceEnd: number, fake = "Ana") => ({
    sourceStart,
    sourceEnd,
    type: "person" as const,
    fake,
  });
  const old = [mapping(1, 4), mapping(6, 9), mapping(10, 14), mapping(15, 18)];
  const next = [
    mapping(1, 4, "Mary"),
    mapping(5, 9),
    mapping(10, 12),
    mapping(12, 14),
    mapping(15, 17),
    mapping(20, 25),
  ];
  expect(compareMappings(old, next)).toEqual({
    oldRanges: 4,
    sameRange: 1,
    sameRangeChanged: 1,
    expanded: 1,
    resegmented: 1,
    lostCoverage: 1,
    newRanges: 1,
  });
});

it("measures repeated-name agreement separately from coverage", async () => {
  const { repeatedName } = await import("../scripts/studies/style-identity.ts");
  const plain = await repeatedName("Erik Møller", "plain", "leshy-v1");
  const exact = await repeatedName("Erik Møller", "exact", "leshy-v1");
  expect(plain).toMatchObject({ covered: 1, different: 0 });
  expect(exact).toMatchObject({ covered: 1, different: 0, wrongOwner: 0 });
});
