import { expect, it } from "vite-plus/test";
import { identityMass, review, suggestion } from "../scripts/studies/soft-evidence.ts";
import { desktopOutcome } from "../scripts/studies/desktop-choice.ts";

it("sums the name classes before deciding whether a single label won", () => {
  const labels = ["O", "B-GIVEN_NAME", "I-SURNAME", "B-COMPANY_NAME", "B-USERNAME"];
  const logits = new Float32Array([900, 899, 899, 899, 898]);
  expect(identityMass(labels, logits)).toBeCloseTo(3 / (Math.E + 3 + 1 / Math.E));
  expect(() => identityMass(labels, logits.slice(1))).toThrow("count");
});

it("ranks only visible tokens with letters, using labels after selection", () => {
  const input = "\x1b[34mAna Cruz 42 proc";
  const row = {
    input,
    id: "chat/1/late",
    format: "target",
    gold: [{ start: 5, end: 13, type: "person" }],
  };
  const outcome = desktopOutcome(row, { output: input, replacements: [], leftovers: [] });
  const units = [
    [4, 5],
    [5, 8],
    [9, 13],
    [14, 16],
    [17, 21],
  ].map(([start, end], position) => ({ start: start!, end: end!, position }));
  const scores = [1, 0.05, 0.04, 0.99, 0.08];
  const item = suggestion(row, outcome, units, scores);
  expect(item).toMatchObject({
    highest: 0.08,
    eligible: 3,
    located: false,
    missed: true,
    random: 2 / 3,
  });
  const reduced = suggestion(row, { ...outcome, ranges: [[17, 21]] }, units, scores);
  expect(reduced).toMatchObject({ highest: 0.05, eligible: 2, located: true, random: 1 });
  expect(review([reduced, item], 0.08)[0]).toMatchObject({ flagged: 1, located: 0 });
  expect(review([reduced, item])[1]).toMatchObject({
    flaggedWithMiss: 2,
    located: 1,
    incidentsLocated: 1,
  });
});

it("ranks nearby visible words before other capitals and keeps UTF-16 offsets", async () => {
  const { neighbor } = await import("../scripts/studies/review-neighbors.ts");
  const input = "🌲 Config\nowner=\x1b[34mAna\x1b[0m Cruz";
  const start = input.indexOf("Ana");
  const end = input.indexOf("Cruz");
  expect(neighbor(input, [[start, start + 3]])).toEqual({ start: end, end: end + 4 });
  expect(neighbor("Café\nAnaCr", [[5, 8]])).toEqual({ start: 8, end: 10 });
  expect(neighbor("foo Bar Baz", [])).toEqual({ start: 4, end: 7 });
  expect(neighbor("Ana", [[0, 3]])).toBeUndefined();
});
