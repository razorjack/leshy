import type { Replacement } from "../../src/core/types.ts";
import { pairedChanges, touchedControl, type ControlledCase } from "./coverage-delta.ts";

type Edit = Pick<Replacement, "sourceStart" | "sourceEnd" | "fake">;
type Observation = { output: string; spans: Edit[]; unsafe: boolean };

const measure = (row: ControlledCase, observation: Observation) => {
  const { spans, unsafe } = observation;
  const mask = new Uint8Array(row.input.length);
  for (const edit of spans) mask.fill(1, edit.sourceStart, edit.sourceEnd);
  const target = row.gold[0];
  const covered = target && mask.subarray(target.start, target.end);
  const marked = row.gold.reduce((sum, mark) => sum + mark.end - mark.start, 0);
  const exact = row.gold.map(
    ({ start, end }) =>
      spans.find((edit) => edit.sourceStart === start && edit.sourceEnd === end)?.fake,
  );
  const comparable = exact.length === 2 && exact.every((fake) => fake !== undefined);
  return {
    documents: 1,
    unsafe: Number(unsafe),
    blanket: Number(!!target && marked < mask.length && !mask.includes(0)),
    incomplete: Number(!!covered?.includes(0)),
    whole: Number(!!covered && !covered.includes(1)),
    exact: Number(exact[0] !== undefined),
    comparable: Number(comparable),
    identical: Number(comparable && exact[0] === exact[1]),
    sameIgnoringCase: Number(comparable && exact[0]!.toLowerCase() === exact[1]!.toLowerCase()),
    action: Number(touchedControl(row, spans)),
    alarm: Number(!target && spans.length > 0),
  };
};

type Counts = ReturnType<typeof measure>;
const groupsFor = (row: ControlledCase) => {
  const [, index, layout, style, form, role] = row.id.split("/");
  if (!index || !layout || !style || !form || !role) throw Error("Missing accent condition");
  return [
    "all",
    role,
    role + "/" + form,
    role + "/" + form + "/" + style,
    "layout/" + layout,
    "item/" + index,
  ];
};

const group = (before: Counts, after: Counts) => ({
  before: { ...before },
  after: { ...after },
  lostLink: 0,
  gainedLink: 0,
  delta: pairedChanges(),
});
const sum = (totals: Counts, counts: Counts) => {
  for (const key of Object.keys(counts) as (keyof Counts)[]) totals[key] += counts[key];
};

export const accentReport = () => {
  const groups = new Map<string, ReturnType<typeof group>>();
  const record = (row: ControlledCase, first: Observation, second: Observation) => {
    const before = measure(row, first),
      after = measure(row, second);
    for (const key of groupsFor(row)) {
      const existing = groups.get(key);
      const current = existing ?? group(before, after);
      current.delta.record(row, first, second);
      if (existing) {
        sum(current.before, before);
        sum(current.after, after);
      }
      if (before.sameIgnoringCase && !after.sameIgnoringCase) current.lostLink++;
      if (!before.sameIgnoringCase && after.sameIgnoringCase) current.gainedLink++;
      groups.set(key, current);
    }
  };
  const summary = () =>
    Object.fromEntries(
      Array.from(
        groups,
        ([key, { delta, ...counts }]) => [key, { ...counts, changes: delta.counts }] as const,
      ),
    );
  return { record, summary };
};
