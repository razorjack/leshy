import { expect, it } from "vite-plus/test";
import { collisionCases } from "../scripts/studies/collisions.ts";

it("holds log lines and the set of companies fixed while permuting the declarations", () => {
  const rotated = collisionCases("rotated");
  const shared = collisionCases("shared");
  const aliases = collisionCases("alias");
  const companies = (rows: typeof shared) =>
    rows.map(({ input, gold: [field] }) => input.slice(field!.start, field!.end)).sort();
  expect(companies(rotated)).toEqual(companies(shared));
  expect(shared).toHaveLength(384);
  expect(new Set([...shared, ...rotated].map(({ input }) => input)).size).toBe(768);
  for (const [i, row] of shared.entries()) {
    const heading = row.controls[0]!;
    const label = row.input.slice(heading.start, heading.end);
    const alias = aliases[i]!;
    expect(alias.input).toBe(row.input);
    expect(alias.gold).toContainEqual({ ...heading, type: "org" });
    expect(alias.gold).toContainEqual(row.gold[0]);
    const reference = rotated[i]!;
    const control = reference.controls[0]!;
    expect(reference.input.slice(control.start, control.end)).toBe(label);
    expect(row.input.replace(/company="[^"]+"/, "")).toBe(
      reference.input.replace(/company="[^"]+"/, ""),
    );
    const field = row.gold[0]!;
    expect(row.input.slice(field.start, field.end).toUpperCase()).toBe(
      label.toUpperCase() + " LLC",
    );
  }
});
