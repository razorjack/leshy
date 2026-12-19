import { expect, it } from "vite-plus/test";
import { timelineCases } from "../scripts/studies/timeline.ts";

it("varies only the log prefix across each set of six formats", () => {
  const inputs = new Set<string>();
  for (const split of ["explore", "confirm"] as const) {
    const rows = timelineCases(split);
    expect(rows).toHaveLength(4032);
    expect(new Set(rows.map((row) => row.id)).size).toBe(rows.length);
    expect(rows.filter((row) => !row.gold.length)).toHaveLength(1512);
    const groups = new Map<string, Set<string>>();
    for (const row of rows) {
      inputs.add(row.input);
      const heading = row.controls[0] ?? row.gold[0]!;
      const visible = row.input.slice(heading.start);
      const marks = [...row.controls, ...row.gold];
      const values = marks.map(({ start, end }) => row.input.slice(start, end));
      if (!visible.startsWith(values[0] + ": ") || values.some((value) => !value.trim()))
        throw new Error(row.id);
      if (marks.length === 2 && marks[1]!.start <= heading.end) throw new Error(row.id);
      const key = row.id.replace("/" + row.format + "/", "/");
      const variants = groups.get(key) ?? new Set<string>();
      variants.add(JSON.stringify([visible, values, row.gold.map((mark) => mark.type)]));
      groups.set(key, variants);
    }
    expect(groups.size).toBe(672);
    expect([...groups.values()].every((variants) => variants.size === 1)).toBe(true);
  }
  expect(inputs.size).toBe(8064);
});
