import { expect, it } from "vite-plus/test";
import { cueCases } from "../scripts/studies/context-cues.ts";
import { cueGroup } from "../scripts/studies/context-cue-report.ts";
import { desktopOutcome } from "../scripts/studies/desktop-choice.ts";

it("changes only the type of the record in each cue pair", () => {
  const rows = cueCases();
  expect(rows).toHaveLength(2304);
  expect(new Set(rows.map((r) => r.input)).size).toBe(rows.length);
  for (let i = 0; i < rows.length; i += 2) {
    const yes = rows[i]!,
      no = rows[i + 1]!;
    const mark = yes.gold[0]!;
    expect(no.gold).toEqual([]);
    expect(
      yes.input.replace("type: person", "type: preset").replace("type: company", "type: palette"),
    ).toBe(no.input);
    expect(mark.start).toBeGreaterThan(0);
    expect(yes.input.slice(mark.start, mark.end)).toBe(no.input.slice(mark.start, mark.end));
  }
});

it("keeps a recovered name and a newly damaged matching control out of the successes", () => {
  const rows = cueCases().slice(0, 2);
  const mark = rows[0]!.gold[0]!;
  const empty = { output: "", replacements: [], leftovers: [] };
  const base = desktopOutcome({ id: "empty", format: "test", input: "", gold: [] }, empty);
  const clean = { ...base, ranges: [], falseAlarms: 0 };
  const exposed = { ...clean, whole: 1, unsafeDocuments: 1 };
  const covered = { ...clean, ranges: [[mark.start, mark.end] as const] };
  const baseline = {
    suite: "cues",
    model: "first",
    outputs: "",
    corpus: "",
    records: [exposed, clean],
  };
  const other = {
    ...baseline,
    model: "second",
    records: [covered, { ...covered, falseAlarms: 1 }],
  };
  expect(cueGroup(rows, baseline, other, "all")).toMatchObject({
    success: 0,
    won: 0,
    recovered: 1,
    newlyChanged: 1,
    target: 1,
    unrelated: 0,
  });
  other.records[1] = clean;
  expect(cueGroup(rows, baseline, other, "all")).toMatchObject({
    success: 1,
    strict: 1,
    won: 1,
    wonCells: 1,
    stayedClean: 1,
  });
  expect(cueGroup(rows, other, baseline, "all")).toMatchObject({
    lost: 1,
    newWhole: 1,
    lostValues: 1,
  });
  other.records[0]!.violations = 1;
  expect(cueGroup(rows, baseline, other, "all")).toMatchObject({
    invalidAfter: 1,
    valid: 0,
    won: 0,
  });
});
