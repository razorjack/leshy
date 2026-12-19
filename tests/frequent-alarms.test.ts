import { expect, it } from "vite-plus/test";
import { collectAlarms, frequentAlarms } from "../scripts/studies/frequent-alarms.ts";
import { observe } from "../scripts/studies/semantic-replay.ts";

it("counts distinct layouts and learns exact text only from fully labeled clean controls", async () => {
  const frame = async (input: string, format: string) => {
    const row = { id: input, input, format, gold: [] };
    const entries = [{ type: "org", detector: "org", start: 0, end: input.length, score: 0.99 }];
    return { row, entries, original: await observe(row, entries) };
  };
  const first = await frame("Golden South", "first");
  const second = await frame("Golden South", "second");
  const mixed = await frame("Birch Studio", "second");
  const third = await frame("Orchard Grove", "third");
  const select = collectAlarms([
    first,
    first,
    second,
    await frame("GOLDEN SOUTH", "first"),
    { ...mixed, row: { ...mixed.row, gold: [{ start: 0, end: 12, type: "org" }] } },
    { ...third, row: { ...third.row, fragments: ["Orchard"] } },
  ]);
  expect(select(1)).toEqual(["GOLDEN SOUTH", "Golden South"]);
  expect(select(2)).toEqual(["Golden South"]);
  expect(select(3)).toEqual([]);
});

it("rejects unavailable predictions instead of training on a fallback", async () => {
  await expect(frequentAlarms(async () => null)).rejects.toThrow("Missing inference");
});
