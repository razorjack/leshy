import { expect, it } from "vite-plus/test";
import { additionEffect, exactPrediction, relation } from "../scripts/studies/addition-score.ts";
import { additionStudy } from "../scripts/studies/addition-study.ts";

const person = { start: 0, end: 5, type: "person" };
const row = {
  id: "pair",
  format: "test",
  input: "Alice\nBob",
  gold: [person, { start: 6, end: 9, type: "person" }],
};
const prediction = exactPrediction(person)!;
const mask = (start: number, end: number) => ({
  output: String(start),
  unsafe: true,
  spans: [{ sourceStart: start, sourceEnd: end }],
});

it("distinguishes an exact hit from equivalent coverage by fragments or another type", () => {
  expect(relation(person, [prediction])).toBe("exact");
  expect(relation(person, [{ ...prediction, type: "org" }])).toBe("covered");
  expect(
    relation(person, [
      { ...prediction, end: 2 },
      { ...prediction, start: 2 },
    ]),
  ).toBe("covered");
  expect(relation(person, [{ ...prediction, start: 4, end: 8 }])).toBe("partial");
  expect(relation(person, [{ ...prediction, start: 5, end: 8 }])).toBe("disjoint");
  expect(exactPrediction({ ...person, type: "username" })).toBeUndefined();
});

it("keeps a distant exposure visible even when the target gain is larger", () => {
  expect(additionEffect(row, 0, mask(6, 9), mask(0, 5))).toMatchObject({
    gainedUnits: 5,
    lostUnits: 3,
    targetFull: true,
    otherLetter: true,
    remoteLetter: true,
    exposed: true,
    newUnsafe: false,
  });
  const sameLine = { ...row, input: "Alice Bob" };
  expect(additionEffect(sameLine, 0, mask(6, 9), mask(0, 5)).remoteLetter).toBe(false);
  const punctuation = { ...row, input: "Alice\n-B." };
  expect(additionEffect(punctuation, 0, mask(6, 9), mask(7, 8))).toMatchObject({
    otherLoss: true,
    remoteLoss: true,
    remoteLetter: false,
    exposed: false,
    lostUnits: 2,
  });
});

it("counts each missing target once and leaves exact hits alone", async () => {
  const study = await additionStudy([row], async () => [prediction]);
  expect(study.exact).toBe(1);
  expect(study.groups.disjoint).toMatchObject({
    trials: 1,
    targetFull: 1,
    gainedUnits: 3,
    lost: 0,
  });
  expect(study.groups.covered.trials + study.groups.partial.trials).toBe(0);
});
