import { expect, it } from "vite-plus/test";
import { mixedReviewRow, mixedScores, mixedReviewReport } from "../scripts/studies/mixed-review.ts";
import { mixedStudy } from "../scripts/studies/mixed-study.ts";

const masks = {
  original: "110000",
  decoded: "111000",
  other: "001100",
  suffix: "110001",
  confidence: [0.6, 0.3],
};
const first = { start: 0, end: 2, type: "person" };
const second = { start: 2, end: 5, type: "org" };

it("separates selecting a document from pointing at the unmasked occurrence", () => {
  const row = mixedReviewRow(masks, [first, second]);
  expect(row.scores).toMatchObject({
    stages: 1 / 6,
    rejected: 1,
    peerAdded: 2,
    peerRemoved: 2,
    probeAdded: 1,
    peerFraction: 2 / 6,
    confidence: -0.3,
  });
  expect(row.errors).toMatchObject({
    whole: true,
    multiple: true,
    nonempty: true,
    peerTouches: true,
    peerCovers: false,
    probeTouches: false,
    probeSame: false,
  });
  const clean = mixedReviewRow(masks, []);
  expect(clean.scores).toEqual(row.scores);
  expect(clean.errors.alarm).toBe(true);
  expect(clean.errors.whole).toBe(false);
  expect(() => mixedScores({ ...masks, other: "110" })).toThrow("masks");
});

it("counts each document once and distinguishes complete, partial and shared misses", () => {
  const two = mixedReviewRow({ ...masks, original: "000000", other: "000000", suffix: "111110" }, [
    first,
    second,
  ]);
  expect(two.errors).toMatchObject({
    whole: true,
    peerSame: true,
    probeCovers: true,
    nonempty: false,
  });
  const partial = mixedReviewRow({ ...masks, original: "111000" }, [first, second]);
  expect(partial.errors).toMatchObject({ whole: false, exposed: true, peerTouches: false });
  const rows = [two, ...Array(19).fill(partial)];
  const result = mixedReviewReport(rows);
  const primary = result.all.find((row) => row.percent === 10 && row.policy === "uniform")!;
  expect(primary.selected.whole).toBeCloseTo(0.1);
  expect(primary.counts.whole).toBe(1);
  expect(result.nonempty[0]!.counts.whole).toBe(0);
  expect(result.nonempty[0]!.documents).toBe(19);
  expect(mixedReviewReport([two]).nonempty).toEqual([]);
});

it("projects probe replacements to the original input and treats adapter failure as an error", async () => {
  const rows = [{ id: "sample", input: "waiting", format: "test", gold: [first] }];
  const inputs: string[] = [];
  const stub = async (input: string) => {
    inputs.push(input);
    return [];
  };
  const report = await mixedStudy(rows, stub, stub);
  expect(inputs).toEqual([
    "waiting",
    'waiting\nname="Alex Park"',
    "waiting",
    'waiting\nname="Alex Park"',
  ]);
  expect(report.desktop.all[0]!.counts).toMatchObject({ whole: 1, peerSame: 1, probeSame: 1 });
  await expect(mixedStudy(rows, async () => null, stub)).rejects.toThrow("Missing predictions");
});
