import { expect, it } from "vite-plus/test";
import { ownerRows, type OwnerRow } from "../scripts/studies/record-owners.ts";
import { ownerReport } from "../scripts/studies/owner-score.ts";

const cases = ownerRows();

const fake = (row: OwnerRow, word: string) => {
  const edit = (range: OwnerRow["target"], fake: string) => ({
    sourceStart: range.start,
    sourceEnd: range.end,
    fake,
  });
  return {
    output: word,
    edits: [edit(row.local, "Ada Gray"), edit(row.remote, "Lee Hall"), edit(row.target, word)],
  };
};

it("distinguishes owner changes from changes in spelling and coverage", () => {
  const left = cases[0]!,
    right = cases[1]!;
  const report = ownerReport();
  report.record(
    { row: left, before: fake(left, "Lee"), after: fake(left, "Ada") },
    { row: right, before: fake(right, "Ada"), after: fake(right, "ADA") },
  );
  expect(report.groups["contact/shared/all"]).toMatchObject({
    documents: 2,
    lost: 0,
    gained: 0,
    newLocal: 1,
    lostRemote: 1,
    lostLocal: 0,
    beforeSwitches: 1,
    afterSwitches: 0,
    beforeSpellingChanges: 1,
    afterSpellingChanges: 0,
  });
});

it("flags a newly linked technical word even when it was already hidden", () => {
  const i = cases.findIndex((row) => row.role === "technical");
  const left = cases[i]!,
    right = cases[i + 1]!;
  const report = ownerReport();
  report.record(
    { row: left, before: fake(left, "Jo"), after: fake(left, "Ada") },
    { row: right, before: fake(right, "Jo"), after: fake(right, "Lee") },
  );
  expect(report.groups["technical/shared/all"]).toMatchObject({
    newTechnicalLinks: 2,
    damaged: 0,
    afterSwitches: 1,
  });
});
