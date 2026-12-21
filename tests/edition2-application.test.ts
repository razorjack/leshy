import { expect, it } from "vite-plus/test";
import { finalScore, verifyEdits } from "../scripts/edition2/application.ts";
import { render } from "../scripts/edition2/panel/input.ts";
import type { ScrubResult } from "../src/core/types.ts";

const row = render(
  {
    id: "test",
    locale: "en",
    family: 1,
    note: "",
    positive: "🪵 {{tech:t|task}}={{person:p|Ava}}!",
    clean: "{{tech:t|task}}=done",
  },
  "positive",
  "plain",
);
const output = "🪵 task=Z!";
const edit = {
  sourceStart: 8,
  sourceEnd: 11,
  start: 8,
  end: 9,
  fake: "Z",
  detector: "test",
  type: "person",
  label: "Person",
} as const;
const result: ScrubResult = { output, replacements: [edit], leftovers: [] };

it("checks untouched text and output coordinates independently of coverage", () => {
  expect(finalScore(row, result)).toMatchObject({
    targets: [{ after: "111", literal: false }],
    damaged: 0,
    extra: 0,
  });
  expect(() => verifyEdits(row.input, { ...result, output: "🪵 mask=Z!" })).toThrow();
  expect(() => verifyEdits(row.input, { ...result, output: output + "!" })).toThrow();
  expect(() => verifyEdits(row.input, { ...result, replacements: [edit, edit] })).toThrow();
  for (const field of ["start", "end", "sourceStart", "sourceEnd"] as const)
    expect(() =>
      verifyEdits(row.input, { ...result, replacements: [{ ...edit, [field]: edit[field] + 1 }] }),
    ).toThrow();
});

it("keeps literal survival separate and never invents model proposals", () => {
  const same = finalScore(row, {
    ...result,
    output: row.input,
    replacements: [{ ...edit, fake: "Ava", end: 11 }],
  });
  expect(same.targets).toEqual([{ after: "111", literal: true }]);
  expect(same.changed).toBe(false);
  expect(same).not.toHaveProperty("rawChange");
});

it("reverses every workload in a separate pass and distinguishes native Nym from the desktop candidate", async () => {
  const { schedule } = await import("../scripts/edition2/quiet-plan.ts");
  expect(schedule.length).toBe(48);
  expect(new Set(schedule.map((j) => j.id)).size).toBe(48);
  const jobs = schedule.map((j) => j.id.slice(2));
  expect(jobs.slice(24)).toEqual(jobs.slice(0, 24).reverse());
  expect(jobs).toContain("native-nym");
  expect(jobs).toContain("edits-nym");
});
