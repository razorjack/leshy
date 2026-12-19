import { expect, it } from "vite-plus/test";
import { disjoint } from "../scripts/studies/disjoint.ts";

const input = "Task 30123 assigned to Will  Turner (Orchard  Labs).";
const start = input.indexOf("Orchard");
const end = input.indexOf(")");
const first = input.indexOf("Will");
const row = {
  id: "request",
  format: "request",
  input,
  gold: [
    { start: first, end: first + 12, type: "person" },
    { start, end, type: "org" },
  ],
  controls: [],
};
const entries = [
  { start: first, end: first + 12, type: "person", detector: "person", score: 0.987 },
  { start: start - 1, end: start, type: "org", detector: "org", score: 0.437 },
  { start, end, type: "org", detector: "org", score: 0.498 },
];

it("can expose a company by removing an adjacent parenthesis before resolution", async () => {
  const study = await disjoint([row], async () => entries);
  expect(study.early).toMatchObject({ removed: 1, restored: 1, lost: end - start, newUnsafe: 1 });
  expect(study.late).toMatchObject({ removed: 0, restored: 0, lossDocuments: 0 });
});

it("keeps overlapping predictions and scores clean cases separately", async () => {
  const control = { ...row, input: "Review Server", gold: [] };
  const study = await disjoint([row, control], async (_, index) =>
    index ? [{ ...entries[0]!, start: 0, end: control.input.length }] : entries.slice(0, 1),
  );
  expect(study.early).toMatchObject({ removed: 1, affected: 1, clearedAlarms: 1, lost: 0 });
  expect(study.late).toMatchObject({ removed: 1, clearedAlarms: 1, lossDocuments: 0 });
  await expect(disjoint([row], async () => null)).rejects.toThrow("Missing inference");
});
