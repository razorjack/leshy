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

it("rebuilds the worker tables from the verified Ryzen archive and checks the displayed counts in the research note", async () => {
  const { execFileSync } = await import("node:child_process");
  const { readFileSync } = await import("node:fs");
  const { createHash } = await import("node:crypto");
  const path = "docs/evaluation/v2/application";
  const hash = createHash("sha256")
    .update(readFileSync(path + ".json.gz"))
    .digest("hex");
  expect(hash).toEqual("47ce7c8477c2cd8505f289e4cb35d2e05e392abf8df62d7666520082f4496e50");
  expect(
    execFileSync(process.execPath, ["scripts/edition2/application-export.ts"], {
      encoding: "utf8",
    }).trim(),
  ).toEqual("Verified 3e77296da96fb44af9f58c1edcabba8c69bdc0b7945c8c670e4d4eb20224af2a");
  const lines = readFileSync(path + ".csv", "utf8")
    .trim()
    .split("\n")
    .slice(1);
  const rows = lines.map((line) => line.split(","));
  expect(rows).toHaveLength(15);
  const table = readFileSync(path + ".md", "utf8")
    .split("\n")
    .map((line) =>
      line
        .split("|")
        .slice(1, -1)
        .map((s) => s.trim()),
    )
    .filter((cells) => cells.length === 8 && /^\d+$/.test(cells[2]!));
  expect(table.map((row) => row.slice(2))).toEqual(
    rows.map((row) => [4, 5, 6, 7, 10, 11].map((i) => row[i])),
  );
  for (const row of rows) {
    expect(row.slice(2, 4)).toEqual(["96", "96"]);
    expect(row.slice(4, 7).reduce((n, v) => n + Number(v), 0)).toBe(139);
  }
});
