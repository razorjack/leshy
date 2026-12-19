import { expect, it } from "vite-plus/test";
import { serviceReport } from "../scripts/studies/service-score.ts";
import { serviceOrder, servicePairs } from "../scripts/studies/service-pairs.ts";

it("keeps the same values in different roles and marks both occurrences of a business", () => {
  const inputs = new Set<string>();
  for (const split of ["explore", "confirm"] as const) {
    const rows = servicePairs(split);
    expect(rows).toHaveLength(1470);
    expect(new Set(rows.map(({ id }) => id)).size).toBe(rows.length);
    expect(rows.filter(({ gold }) => gold.length === 0)).toHaveLength(180);
    for (const { id, input, gold, controls, format } of rows) {
      inputs.add(input);
      const marks = [...gold, ...controls].sort((a, b) => a.start - b.start);
      const variant = Number(id.split("/").at(-1));
      if (marks.length !== (variant < 4 ? 2 : 3)) throw new Error(id);
      if (format === "parties" && controls.length) throw new Error(id);
      let offset = 0;
      for (const { start, end } of marks) {
        if (offset > start || end > input.length || !input.slice(start, end).trim())
          throw new Error(id);
        offset = end;
      }
      if (variant !== 4 && variant !== 5) continue;
      const companies = gold.filter((mark) => mark.type === "org");
      const declaration = companies.pop()!;
      const name = input.slice(declaration.start, declaration.end);
      if (
        !companies.some(({ start, end }) => input.slice(start, end).toLowerCase() + " Ltd" === name)
      )
        throw new Error(id);
    }
  }
  expect(inputs.size).toBe(2940);
});

it("requires the complete source mask in all four contexts", () => {
  const report = serviceReport();
  const rows = servicePairs("explore");
  for (const row of rows) {
    const expected = row.gold.map(({ start, end }) => ({ sourceStart: start, sourceEnd: end }));
    if (row.id === "explore/0/0/event/4") {
      expected[0]!.sourceStart++;
      expected[0]!.sourceEnd++;
    }
    report.record(row, expected);
  }
  expect(report.summary()).toMatchObject({
    groups: 180,
    allExact: 179,
    counts: {
      alone: { exact: 180, over: 0, under: 0 },
      serviceDeclared: { exact: 179, over: 1, under: 1 },
      commandDeclared: { exact: 180, over: 0, under: 0 },
      unrelatedPerson: { exact: 180, over: 0, under: 0 },
    },
  });
});

it("rejects incomplete or duplicated service contexts", () => {
  const report = serviceReport();
  const first = servicePairs("explore")[0]!;
  report.record(first, []);
  expect(report.summary).toThrow("Incomplete");
  expect(() => report.record(first, [])).toThrow("Repeated");
});

it("changes field order without changing the meanings or values of the fields", () => {
  const inputs = new Set<string>();
  for (const split of ["explore", "confirm"] as const) {
    const rows = serviceOrder(split);
    expect(rows).toHaveLength(336);
    expect(rows.filter(({ gold }) => !gold.length)).toHaveLength(48);
    const groups = new Map<string, Set<string>>();
    for (const { id, format, input, gold, controls } of rows) {
      inputs.add(input);
      const key = id.replace(format, "");
      const values = groups.get(key) ?? new Set<string>();
      const marked = gold.map(({ type, start, end }) => type + "=" + input.slice(start, end));
      const clean = controls.map(({ start, end }) => input.slice(start, end));
      values.add(JSON.stringify([marked.sort(), clean.sort()]));
      groups.set(key, values);
    }
    expect(groups.size).toBe(42);
    expect([...groups.values()].every((group) => group.size === 1)).toBe(true);
  }
  expect(inputs.size).toBe(672);
});
