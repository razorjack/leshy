import { expect, it } from "vite-plus/test";
import { digest } from "../scripts/climb/score.ts";
import { nfcRows, secondInput } from "../scripts/studies/second-pass.ts";
import { latePlans, secondDelta, secondReport } from "../scripts/studies/second-score.ts";

it("reuses the exact normalization development set", () => {
  const rows = nfcRows();
  expect(rows).toHaveLength(4389);
  expect(digest(rows)).toBe("c4aa0fa2ee0184eb2b30c6d45793f790ce2a4fb981b8d65448c494d76b427892");
});

const interval = (sourceStart: number, sourceEnd: number, detector = "person") => ({
  sourceStart,
  sourceEnd,
  detector,
});

it("keeps all source positions when two passes disagree about span boundaries", () => {
  const original = [interval(0, 3), interval(4, 8)];
  const spanning = interval(0, 6);
  const input = "Ada Bell";
  const plans = latePlans(input, original, [spanning]);
  expect(plans.lateContaining).toContain(spanning);
  expect(plans.lateStrict).toEqual(original);
  expect(latePlans(input, original, [interval(0, 8)]).lateWord).toEqual(original);
  expect(latePlans(input, original, [interval(0, 8, "org")]).lateContaining).toEqual(original);
  const word = interval(4, 8);
  expect(latePlans(input, [interval(5, 6)], [word]).lateWord).toContain(word);
});

it("counts each untouched occurrence and newly covered control independently", () => {
  const row = {
    input: "A. A. x y",
    id: "pair",
    format: "pair",
    gold: [
      { start: 0, end: 2, type: "person" },
      { start: 3, end: 5, type: "person" },
    ],
    controls: [
      { start: 6, end: 7 },
      { start: 8, end: 9 },
    ],
  };
  const raw = [interval(0, 1), interval(6, 7)];
  const after = [interval(3, 4), interval(8, 9)];
  expect(secondDelta(row, raw, after)).toMatchObject({
    newWhole: 1,
    recoveredWhole: 1,
    lost: 1,
    gained: 1,
    newControls: 1,
    clearedControls: 1,
    recovered: 0,
  });
  const summary = secondReport();
  expect(() => summary.record(row, raw, { lateUnion: after })).toThrow("Union lost");
  summary.record(row, raw, latePlans(row.input, raw, after));
  expect(summary.groups.all!.lateUnion).toMatchObject({ recovered: 1, newControls: 1, lost: 0 });
});

it("changes word initials without moving offsets or consulting annotations", () => {
  const input = '🔧 error_id=42a | person="a\u0301da lópez" ßeta o’neil 𐐨';
  const titled = secondInput(input, "initials");
  expect(titled).toBe('🔧 Error_id=42a | Person="A\u0301da López" ßeta O’Neil 𐐀');
  expect(titled.length).toBe(input.length);
  expect(secondInput(input, "nfc")).toBe(input.replace("a\u0301", "á"));
});

it("detects wider false alarms even when the document and control already had one", () => {
  const row = {
    input: "État Initial",
    id: "label",
    format: "label",
    gold: [],
    controls: [{ start: 0, end: 4 }],
  };
  expect(secondDelta(row, [interval(0, 1)], [interval(0, 4)])).toMatchObject({
    newAlarms: 0,
    newControls: 0,
    extendedAlarms: 1,
    extraOnExistingAlarms: 3,
    extendedControls: 1,
    extendedControlDocuments: 1,
  });
  expect(secondDelta(row, [interval(0, 4)], [interval(0, 1)])).toMatchObject({
    extendedAlarms: 0,
    extendedControls: 0,
  });
});
