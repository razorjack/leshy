import { coverageDelta, type ControlledCase } from "./coverage-delta.ts";

const contexts = new Map<string, string>([
  ["0", "alone"],
  ["4", "serviceDeclared"],
  ["5", "commandDeclared"],
  ["6", "unrelatedPerson"],
]);

type Span = { sourceStart: number; sourceEnd: number };
type Mask = { lost: number; damaged: number };

// Hold the original record fixed. A later declaration should change
// exactly one of its two values. An unrelated name should change neither.
export const serviceReport = () => {
  const groups = new Map<string, Map<string, Mask>>();
  const record = (row: ControlledCase, spans: Span[]) => {
    if (row.format === "parties") return;
    const variant = row.id.split("/").at(-1)!;
    const context = contexts.get(variant);
    if (!context) return;
    const prefix = row.input.replace(/\n(?:full_name|company)="[^"]+"$/, "");
    const group = groups.get(prefix) ?? new Map<string, Mask>();
    if (group.has(context)) throw new Error("Repeated service context " + row.id);
    const expected = row.gold.map(({ start, end }) => ({ sourceStart: start, sourceEnd: end }));
    group.set(context, coverageDelta(row, expected, spans));
    groups.set(prefix, group);
  };

  const summary = () => {
    const counts: Record<string, { exact: number; under: number; over: number }> = {};
    for (const context of contexts.values()) counts[context] = { exact: 0, under: 0, over: 0 };
    let allExact = 0;
    for (const group of groups.values()) {
      if (group.size !== contexts.size) throw new Error("Incomplete service contexts");
      let exact = true;
      for (const [context, { lost, damaged }] of group) {
        const result = counts[context]!;
        if (lost) result.under++;
        if (damaged) result.over++;
        if (!lost && !damaged) result.exact++;
        else exact = false;
      }
      if (exact) allExact++;
    }
    return { groups: groups.size, allExact, counts };
  };
  return { record, summary };
};
