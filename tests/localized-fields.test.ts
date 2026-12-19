import { expect, it } from "vite-plus/test";
import { fieldReadings, localizedFields } from "../scripts/studies/localized-fields.ts";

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
