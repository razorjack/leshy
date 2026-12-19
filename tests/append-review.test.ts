import { expect, it } from "vite-plus/test";
import { addedLines, appendRow, fixedPrefix } from "../scripts/studies/append-review.ts";
import { appendStudy } from "../scripts/studies/append-study.ts";

const gold = [{ start: 0, end: 3, type: "person" }];
const first = { original: "0000", decoded: "0110", other: "0001" };

it("distinguishes an unrelated mark from evidence on a miss", () => {
  const extended = { original: "100011", decoded: "100000", other: "111111" };
  const actual = appendRow(first.original, extended, gold);
  expect(actual.errors).toMatchObject({ whole: false, resolvedWhole: true, changed: true });
  const control = fixedPrefix(first, extended);
  expect(control).toEqual({ original: "000011", decoded: "011000", other: "000111" });
  const row = appendRow(first.original, control, gold);
  expect(row.errors).toMatchObject({
    whole: true,
    changed: false,
    stageTouches: true,
    peerTouches: false,
    tailTouched: true,
  });
  expect(row.scores).toEqual({ uniform: 0, emptyMask: 0, stages: 4 / 6, peerAdded: 1 });
  expect(() => fixedPrefix(first, first)).toThrow("Missing appended line");
  expect(() => appendRow("00", first, gold)).toThrow("Invalid original extent");
});

it("resolves the added email and evaluates misses only on the prefix", async () => {
  expect(addedLines[0].length).toBe(addedLines[1].length);
  const rows = [{ id: "sample", input: "Ava!", format: "test", gold }];
  const stub = async () => [];
  const report = await appendStudy(rows, stub, stub);
  for (const model of [report.desktop, report.demo]) {
    expect(model.base![0]!.counts).toMatchObject({ empty: 1, whole: 1 });
    expect(model.email![0]!.counts).toMatchObject({ empty: 0, whole: 1, valueCovered: 1 });
    expect(model.label![0]!.counts).toMatchObject({ empty: 1, whole: 1, tailTouched: 0 });
    expect(model.fixedEmail).toEqual(model.email);
    expect(model.fixedLabel).toEqual(model.label);
  }
  await expect(appendStudy(rows, stub, async () => null)).rejects.toThrow("Missing predictions");
});
