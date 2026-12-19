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

// An alarm on three spellings of the same words in one layout counts
// once. A combination clears only if every prior alarm clears.
export const serviceAlarmGroups = () => {
  const prior = new Set<string>();
  const retained = new Set<string>();
  const record = (row: ControlledCase, before: Span[], after: Span[]) => {
    if (row.gold.length || !before.length) return;
    const index = row.id.split("/").at(-4);
    if (!index) throw new Error("Missing vocabulary index " + row.id);
    const key = index + "/" + row.format;
    prior.add(key);
    if (after.length) retained.add(key);
  };
  return {
    record,
    summary: () => ({ alarmGroups: prior.size, clearedGroups: prior.size - retained.size }),
  };
};
