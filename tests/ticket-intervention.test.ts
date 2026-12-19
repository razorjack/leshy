import { expect, it } from "vite-plus/test";
import { tickets } from "../scripts/studies/ticket-scope.ts";
import { interventionStudy, intervene } from "../scripts/studies/ticket-intervention.ts";

const [matched, other] = tickets().filter((row) =>
  row.id.startsWith("surname/5/0/blank/different/before/"),
);
const person = { ...other!.target, score: 0.835, type: "person" as const, detector: "person" };
const original = { row: other!, entries: [person] };

it("substitutes label, score and range independently even with shifted target offsets", async () => {
  const organization = { ...matched!.target, score: 0.483, type: "org" as const, detector: "org" };
  const result = await intervene({ row: matched!, entries: [organization] }, original);
  expect(result).toMatchObject({
    matched: "0000",
    other: "1111",
    matchedHits: 1,
    otherHits: 1,
    intoMatched: { complete: "1111", range: "0000" },
    intoOther: { complete: "0000" },
  });
});

it("only transfers the complete prediction if the destination had none", async () => {
  const result = await intervene({ row: matched!, entries: [] }, original);
  expect(result?.intoMatched).toEqual({ complete: "1111" });
  expect(result?.intoOther).toEqual({ complete: "0000" });
});
it("excludes unchanged coverage and rejects incomplete or reversed pairs", async () => {
  const rows = [matched!, other!];
  const result = await interventionStudy(rows, async () => []);
  expect(result.losses).toEqual([]);
  await expect(interventionStudy(rows, async () => null)).rejects.toThrow("Missing inference");
  await expect(interventionStudy(rows.reverse(), async () => [])).rejects.toThrow("Mismatched");
});
