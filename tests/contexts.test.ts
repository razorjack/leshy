import { expect, it } from "vite-plus/test";
import { contextProbes } from "../scripts/studies/contexts.ts";

it("varies the name and label in identical contexts and marks only sensitive spans", () => {
  const examples = contextProbes();
  expect(new Set(examples.map(({ id }) => id)).size).toBe(examples.length);
  expect(new Set(examples.map(({ input }) => input)).size).toBe(examples.length);
  expect(examples.filter(({ gold }) => !gold.length)).toHaveLength(960);
  const layouts = new Map<string, Set<string>>();
  for (const { format, id, input, gold } of examples) {
    const kinds = layouts.get(format) ?? new Set();
    const kind = id.split("/")[1]!;
    kinds.add(kind);
    layouts.set(format, kinds);
    const names = gold.filter(({ type }) => type === "person");
    expect(names).toHaveLength(Number(kind === "person"));
    for (const { start, end } of names) {
      expect(input.slice(start, end)).toMatch(/^\p{L}[\p{L}\p{M}'’ -]* [\p{L}\p{M}'’-]+$/u);
    }
    const emails = gold.filter(({ type }) => type === "email");
    const email = "desk@fiction.test";
    expect(emails.map(({ start, end }) => input.slice(start, end))).toEqual(
      input.includes(email) ? [email] : [],
    );
  }
  expect(layouts.size).toBe(12);
  for (const kinds of layouts.values()) expect(kinds).toEqual(new Set(["technical", "person"]));
});
