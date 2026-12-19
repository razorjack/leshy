import { screen } from "../scripts/studies/remote-screen.ts";
import { expect, it } from "vite-plus/test";
import { remoteCases } from "../scripts/studies/remote-cases.ts";
import { remoteStudy } from "../scripts/studies/remote-score.ts";

const cases = remoteCases();
const example = cases.find((row) => row.id === "1/diagnostic/note/compact/adjacent/first")!;
const start = example.input.indexOf("Grace Period");
const seed = { start, end: start + 12, type: "person", detector: "person", score: 0.8 };

it("removes one technical prediction while leaving the distant identity and the input in place", async () => {
  const entries = [seed];
  const result = await remoteStudy([example], async () => entries);
  expect(entries).toEqual([seed]);
  expect(result.groups.compact).toMatchObject({
    documents: 1,
    deletions: 1,
    lost: 1,
    newUnsafe: 1,
    fromFull: 1,
    toWhole: 1,
    restoredControl: 1,
  });
  expect(result.losses).toEqual([{ id: example.id, index: 0 }]);
});

it("does not mistake redundant predictions or a crossing span for a remote dependency", async () => {
  const crossing = { ...seed, start: example.gold[0]!.start };
  const result = await remoteStudy(
    [example, example, example],
    async (_, i) => [[seed, seed], [seed, crossing], []][i]!,
  );
  expect(result.groups.compact).toMatchObject({
    documents: 3,
    deletions: 2,
    crossingDocuments: 1,
    eligibleDocuments: 1,
    lost: 0,
  });
  await expect(remoteStudy([example], async () => null)).rejects.toThrow("Missing inference");
});

it("keeps the annotated identity and diagnostic on separate lines in every layout", () => {
  expect(new Set(cases.map((row) => row.input)).size).toBe(7680);
  expect(new Set(cases.map((row) => row.id)).size).toBe(7680);
  for (const row of cases) {
    const [a, b] = [row.controls[0]!, row.gold[0]!].sort((a, b) => a.start - b.start);
    if (!row.input.slice(a!.end, b!.start).includes("\n")) throw new Error(row.id);
  }
});

it("screens only explicit controls isolated from every marked value", async () => {
  const sameLine = { ...example, input: example.input.replace("\n", " ") };
  const unmarked = { ...example, controls: [] };
  const result = await screen([example, sameLine, unmarked], async () => [seed]);
  expect(result).toMatchObject({
    documents: 3,
    eligible: 1,
    deletions: 1,
    lost: 1,
    newUnsafe: 1,
    lossDocuments: 1,
  });
});
