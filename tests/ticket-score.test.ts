import { expect, it } from "vite-plus/test";
import { ticketLink, ticketReport } from "../scripts/studies/ticket-score.ts";
import { tickets } from "../scripts/studies/ticket-scope.ts";
import { ticketResult, ticketStudy } from "../scripts/studies/ticket-study.ts";

const cases = tickets();
const pair = cases.findIndex(
  (entry, i) => entry.matched && entry.target.start !== cases[i + 1]!.target.start,
);
const row = cases[pair]!,
  other = cases[pair + 1]!;
const edit = (range: typeof row.target, fake = "West") => ({ ...range, fake });

it("uses the position in each ticket when the remote declaration changes length", () => {
  expect(row.target.start).not.toEqual(other.target.start);
  const report = ticketReport();
  report.record(
    row,
    { raw: [], whole: [edit(row.target)], split: [] },
    {
      row: other,
      result: { raw: [], whole: [edit(other.target)], split: [] },
    },
  );
  const result = report.groups["reference/match/all"]!;
  expect(result.wholeEffect.changed).toBe(0);
  expect(result.target).toMatchObject({ lost: row.alias.length, gained: 0, lossRows: 1 });
  expect(result.eligible.full).toBe(1);
  expect(result.split.absent).toBe(1);
});

it("counts a gain and loss even if the number of hidden units stays fixed", () => {
  const report = ticketReport();
  const whole = [edit({ ...other.target, end: other.target.end - 1 })];
  const split = [edit({ ...other.target, start: other.target.start + 1 })];
  report.record(other, { raw: [], whole, split });
  const result = report.groups["reference/other/all"]!;
  expect(result.target).toMatchObject({ lost: 1, gained: 1, changed: 1, lossRows: 1, gainRows: 1 });
  expect(result.whole.partial).toBe(1);
  expect(result.split.partial).toBe(1);
});

it("distinguishes a local link, an accidental double match and an unscorable pair", () => {
  const competing = cases.find((entry) => entry.local)!;
  const remote = edit(competing.declaration, "Noel Knight");
  const local = edit(competing.local!, "Ivy West");
  const target = edit(competing.target);
  expect(ticketLink(competing, [target, remote, local])).toBe("local");
  expect(ticketLink(competing, [target, remote])).toBe("unscored");
  expect(ticketLink(competing, [target, { ...remote, fake: "Noel WEST" }, local])).toBe("both");
  expect(ticketLink(competing, [target, remote, { ...local, fake: "Ivy Lee" }])).toBe("neither");
});

it("excludes crossing predictions from the split and never substitutes rules on inference failure", async () => {
  const entry = {
    start: other.cut - 1,
    end: other.cut + 2,
    score: 0.91,
    detector: "person",
    type: "person" as const,
  };
  const result = await ticketResult(other, [entry]);
  expect(result.split).toBeUndefined();
  const report = ticketReport();
  report.record(other, result);
  expect(report.groups["reference/other/all"]).toMatchObject({
    documents: 1,
    crossing: 1,
    target: { pairs: 0 },
  });
  await expect(ticketStudy([row, other], async () => null)).rejects.toThrow("Inference failed");
});

it("repositions predictions from the second excerpt without losing source units", async () => {
  const entry = { ...row.target, score: 0.98, detector: "person", type: "person" as const };
  const result = await ticketResult(row, [entry]);
  expect(result.split).toContainEqual(expect.objectContaining(row.target));
});
