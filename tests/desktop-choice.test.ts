import { expect, it } from "vite-plus/test";
import { digest } from "../scripts/climb/score.ts";
import { desktopOutcome } from "../scripts/studies/desktop-choice.ts";
import { desktopReport } from "../scripts/studies/desktop-report.ts";
import type { Case } from "../scripts/climb/data.ts";
import { resolveConfig } from "../src/core/config.ts";
import { scrub } from "../src/core/engine.ts";

const row: Case = {
  id: "pair",
  format: "plain",
  input: "Zyla and Petra",
  gold: [
    { start: 0, end: 4, type: "person" },
    { start: 9, end: 14, type: "person" },
  ],
};

const observation = async (start: number, end: number) => {
  const result = await scrub(row.input, {
    config: resolveConfig(),
    semantic: async () => [
      {
        start,
        end,
        text: row.input.slice(start, end),
        score: 0.99,
        type: "person",
        detector: "person",
        source: "semantic",
      },
    ],
  });
  return desktopOutcome(row, result);
};

it("counts a newly exposed and a recovered occurrence even when the totals match", async () => {
  const base = { suite: "pair", model: "test", corpus: digest([row]), outputs: "" };
  const first = { ...base, records: [await observation(0, 4)] };
  const second = { ...base, records: [await observation(9, 14)] };
  const report = desktopReport([row], first, second);
  expect(report.delta).toMatchObject({
    newWhole: 1,
    recoveredWhole: 1,
    lost: 4,
    gained: 5,
    newUnsafe: 0,
    resolvedUnsafe: 0,
  });
  expect(() => desktopReport([], first, second)).toThrow("unpaired");
});

it("excludes failed scans and invalid nested records from coverage comparisons", () => {
  const event = { ...row, format: "event", input: '{"raw":"{}"}', gold: [] };
  const broken = desktopOutcome(event, { output: '{"raw":"x"}', replacements: [], leftovers: [] });
  expect(broken.nested).toBe(1);
  const base = { suite: "event", model: "test", corpus: digest([event]), outputs: "" };
  const report = desktopReport(
    [event],
    { ...base, records: [null] },
    { ...base, records: [broken] },
  );
  expect(report.baseline.errors).toBe(1);
  expect(report.candidate.invalid).toBe(1);
  expect(report.delta.validPairs).toBe(0);
});

it("projects only complete person labels on JSON values, even after Unicode expansion", async () => {
  const { quotedEvidence } = await import("../scripts/studies/quoted-values.ts");
  const input = '{"debug log":"ßeta   abel","tail":"done"}';
  const results = await quotedEvidence(input, async (value) => {
    const text = "SSeta Abel";
    const start = value.indexOf(text);
    expect(start).toBeGreaterThanOrEqual(0);
    return [
      {
        text,
        start,
        end: start + text.length,
        score: 1,
        source: "semantic",
        detector: "person",
        type: "person",
      },
    ];
  });
  const expected = { start: 14, end: 25, text: "ßeta   abel" };
  expect(results).toMatchObject([{ isolated: expected, contextual: expected }]);
  expect(
    await quotedEvidence('{"key":"two words"', async () => {
      throw Error("invalid");
    }),
  ).toEqual([]);
});

it("retains the same ordered occurrences across six representations of each incident", async () => {
  const { desktopIncidents } = await import("../scripts/studies/desktop-incidents.ts");
  const rows = desktopIncidents();
  expect(rows.length).toBe(12 * 16 * 2 * 6);
  expect(new Set(rows.map((r) => r.id)).size).toBe(rows.length);
  const bySource = new Map<string, string[]>();
  for (const row of rows) {
    const key = row.id.split("/").slice(0, 3).join("/");
    const marks = row.gold.map((g) => g.type + "/" + row.input.slice(g.start, g.end));
    expect(marks.length === 0).toBe(key.endsWith("/clean"));
    expect(marks).toEqual(bySource.get(key) ?? marks);
    bySource.set(key, marks);
    if (row.format === "event") expect(JSON.parse(JSON.parse(row.input).raw).detail).toBeTruthy();
  }
  expect(bySource.size).toBe(384);
});

it("projects model spans through SGR without consuming flanking resets or non-SGR commands", async () => {
  const { modelView } = await import("../scripts/studies/style-projection.ts");
  const name = "Ana\x1b[0m Muñoz";
  const input = "🧪 \x1b[38;5;64m" + name + "\x1b[m!\x1b[2J";
  const { text, project } = modelView(input);
  expect(text).toBe("🧪 Ana Muñoz!\x1b[2J");
  const span = {
    start: 3,
    end: 12,
    text: "Ana Muñoz",
    type: "person",
    detector: "person",
    score: 1,
    source: "semantic" as const,
  };
  const projected = project(span);
  expect(projected.text).toBe(name);
  expect(input.slice(projected.start, projected.end)).toBe(name);
  expect(() => project({ ...span, end: 100 })).toThrow("Invalid visible");
});

it("varies log templates while keeping each colored record paired with its plain input", async () => {
  const { variableLogs } = await import("../scripts/studies/variable-logs.ts");
  const { unstyled } = await import("../src/core/detect/terminal.ts");
  const rows = variableLogs();
  expect(rows).toHaveLength(384);
  expect(new Set(rows.map((r) => r.input)).size).toBe(384);
  for (const [i, row] of rows.entries()) {
    if (i % 2) expect(unstyled(row.input)).toBe(rows[i - 1]!.input);
    for (const mark of row.gold) expect(mark.start).toBeGreaterThan(0);
    const lines = row.input.split("\n").filter((l) => l.startsWith("[runner]"));
    expect(new Set(lines.map((l) => l.replace(/\d+/g, "0"))).size).toBe(30);
  }
});
