import { expect, it } from "vite-plus/test";
import {
  fieldContinuations,
  fieldReadings,
  localizedFields,
} from "../scripts/studies/localized-fields.ts";
import {
  actionRange,
  localizedReport,
  nameVocabulary,
} from "../scripts/studies/localized-score.ts";

it("keeps local label and name variants aligned in UTF-16 source coordinates", () => {
  const a = localizedFields("development"),
    b = localizedFields("transfer");
  const seen = new Set<string>();
  for (const rows of [a, b]) {
    expect(rows).toHaveLength(2880);
    for (const r of rows) {
      const { start, end } = r.gold[0]!,
        next = r.controls[0]!;
      if (
        seen.has(r.id) ||
        !r.input.slice(start, end).includes(" ") ||
        r.input.slice(next.start, next.end) !== "state" ||
        next.start < end
      )
        throw Error(r.id);
      seen.add(r.id);
    }
  }
  const original = new Set(a.map((r) => r.input));
  expect(b.some((r) => original.has(r.input))).toBe(false);
  const controls = localizedFields("controls");
  expect(controls).toHaveLength(100);
  expect(controls.every((r) => !r.gold.length)).toBe(true);
});

it("keeps each spelling and layout of an identity in the same vocabulary group", () => {
  for (const pool of ["development", "transfer"] as const) {
    const buckets = new Map<string, Set<string>>();
    for (const row of localizedFields(pool)) {
      const name = row.id.split("/")[2]!;
      const seen = buckets.get(name) ?? new Set<string>();
      seen.add(nameVocabulary(row));
      buckets.set(name, seen);
    }
    expect(buckets.size).toBe(12);
    expect([...buckets.values()].every((group) => group.size === 1)).toBe(true);
    expect(new Set([...buckets.values()].flatMap((seen) => [...seen])).size).toBeGreaterThan(1);
  }
});

it("keeps the first name marked when the rest is a status", () => {
  const rows = fieldContinuations();
  expect(rows).toHaveLength(2160);
  for (const row of rows) {
    const { start, end } = row.gold[0]!;
    const value = row.input.slice(start, end);
    if (row.id.startsWith("action/")) {
      const range = actionRange(row);
      if (!/^[a-z]+(?: +[a-z]+)?$/.test(row.input.slice(range.start, range.end)))
        throw Error(row.id);
    }
    if (
      !value ||
      value.includes(" ") !== row.id.startsWith("surname/") ||
      row.controls[0]!.start !== end ||
      !row.input.slice(end).includes("state")
    )
      throw Error(row.id);
  }
});

it("separates damage to an action from damage to its following metadata", () => {
  const row = fieldContinuations().find((entry) => entry.id.startsWith("action/"))!;
  const report = localizedReport();
  const { start, end } = actionRange(row);
  expect(row.input.slice(start, end)).toBe("disconnected");
  const state = row.input.indexOf("state", end);
  const mask = (sourceStart: number) => ({
    output: String(sourceStart),
    unsafe: false,
    spans: [{ sourceStart, sourceEnd: sourceStart + 1 }],
  });
  report.record(row, mask(state), mask(start));
  const groups = report.summary();
  expect(groups.action!.changes.newMixed).toBe(0);
  expect(groups["action/text"]!.changes.newMixed).toBe(1);
});

it("separates a complete mask from exact boundaries and counts added message damage", () => {
  const report = localizedReport();
  const [name, message] = fieldReadings();
  const { start, end } = name!.gold[0]!;
  const initial = {
    output: "a",
    unsafe: true,
    spans: [{ sourceStart: start, sourceEnd: start + 1 }],
  };
  const final = {
    output: "b",
    unsafe: false,
    spans: [...initial.spans, { sourceStart: start + 1, sourceEnd: end }],
  };
  report.record(name!, initial, final);
  const messageEnd = message!.input.length;
  report.record(
    message!,
    { ...initial, unsafe: false },
    {
      ...final,
      spans: [{ sourceStart: start, sourceEnd: messageEnd }],
    },
  );
  const groups = report.summary();
  expect(groups.name!.before).toMatchObject({ incomplete: 1, whole: 0 });
  expect(groups.name!.after).toMatchObject({ incomplete: 0, exact: 0, excess: 0 });
  expect(groups.message!.changes).toMatchObject({ newAlarms: 0, damaged: messageEnd - start - 1 });
  expect(groups.all!.changes.resolvedUnsafe).toBe(1);
});

it("compares the same record context with a personal or a message value", () => {
  const rows = fieldReadings();
  expect(rows.length).toBe(2160);
  for (let i = 0; i < rows.length; i += 2) {
    const name = rows[i]!,
      message = rows[i + 1]!;
    const field = name.gold[0]!;
    if (
      name.format !== message.format ||
      message.gold.length ||
      !message.input.startsWith(name.input.slice(0, field.start)) ||
      !message.input.endsWith(name.input.slice(field.end))
    )
      throw Error(name.id);
  }
});
