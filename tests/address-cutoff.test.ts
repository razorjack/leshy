import { expect, it } from "vite-plus/test";
import { addressCutoffs } from "../scripts/studies/address-cutoff.ts";

const company = {
  id: "company",
  format: "text",
  input: "Golden South",
  gold: [{ start: 0, end: 12, type: "org" }],
  controls: [],
};
const address = { start: 0, end: 12, score: 0.6, type: "address", detector: "address" };

it("charges an exposed company even though the removed prediction had the wrong label", async () => {
  let calls = 0;
  const study = await addressCutoffs([company], async () => {
    calls++;
    return [address];
  });
  expect(calls).toBe(1);
  expect(study.addresses).toBe(1);
  expect(study.overlapping).toBe(1);
  expect(study.results.find((result) => result.cutoff === 0.6)).toMatchObject({
    removed: 0,
    lost: 0,
    outputs: study.baseline,
  });
  for (const result of study.results.filter((r) => r.cutoff === null || r.cutoff > 0.6)) {
    expect(result).toMatchObject({ removed: 1, affected: 1, lost: 12, newUnsafe: 1 });
  }
});

it("retains other predictions and rejects missing data or rows with actual addresses", async () => {
  const org = { ...address, detector: "org", type: "org" };
  const study = await addressCutoffs([company], async () => [org]);
  for (const result of study.results)
    expect(result).toMatchObject({ removed: 0, differentOutputs: 0, outputs: study.baseline });
  await expect(addressCutoffs([company], async () => null)).rejects.toThrow("Missing inference");
  const actual = { ...company, gold: [{ start: 0, end: 12, type: "address" }] };
  await expect(addressCutoffs([actual], async () => [])).rejects.toThrow("people and companies");
});

it("keeps a weak address fragment next to a confident organization", async () => {
  const input = "task 30677 processed by file monitor | action: birch studio";
  const start = input.indexOf("birch");
  const row = { ...company, input, gold: [{ start, end: input.length, type: "org" }] };
  const study = await addressCutoffs([row], async () => [
    { start, end: start + 5, type: "org", detector: "org", score: 0.579 },
    { ...address, start: start + 6, end: input.length, score: 0.2508 },
  ]);
  expect(study.results[0]).toMatchObject({ cutoff: 0.251, lost: 6, newUnsafe: 1 });
});
