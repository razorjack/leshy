import type { Replacement } from "../../src/core/types.ts";
import { coverageDelta, type ControlledCase } from "./coverage-delta.ts";

type Range = Pick<Replacement, "sourceStart" | "sourceEnd" | "detector">;
const contains = (outer: Range, inner: Range) =>
  outer.sourceStart <= inner.sourceStart &&
  inner.sourceEnd <= outer.sourceEnd &&
  outer.detector === inner.detector;

// These ranges may overlap. Only their union as a binary source mask
// is meaningful. Never send them to a generator.
export const latePlans = (text: string, original: Range[], second: Range[]) => {
  const enclosing = second.filter((next) => original.some((previous) => contains(next, previous)));
  const strict = enclosing.filter((next) =>
    original.every(
      (previous) =>
        previous.sourceEnd <= next.sourceStart ||
        next.sourceEnd <= previous.sourceStart ||
        contains(next, previous),
    ),
  );
  const word = strict.filter((next) =>
    /^[\p{L}\p{M}]+$/u.test(text.slice(next.sourceStart, next.sourceEnd)),
  );
  return {
    lateUnion: [...original, ...second],
    lateContaining: [...original, ...enclosing],
    lateStrict: [...original, ...strict],
    lateWord: [...original, ...word],
  };
};

const maskState = (row: ControlledCase, ranges: Range[]) => {
  const mask = new Uint8Array(row.input.length);
  for (const range of ranges) mask.fill(1, range.sourceStart, range.sourceEnd);
  const untouched = row.gold.map(({ start, end }) => !mask.subarray(start, end).includes(1));
  const controls = (row.controls ?? []).map(({ start, end }) =>
    mask.subarray(start, end).includes(1),
  );
  const unsafe = row.gold.some(({ start, end }) => {
    for (const match of row.input.slice(start, end).matchAll(/[\p{L}\p{N}]/gu)) {
      const offset = start + match.index;
      if (mask.subarray(offset, offset + match[0].length).includes(0)) return true;
    }
    return false;
  });
  return { mask, untouched, controls, unsafe, alarm: !row.gold.length && !!ranges.length };
};

const added = (before: boolean[], after: boolean[]) =>
  after.filter((value, index) => value && !before[index]).length;

export const secondDelta = (row: ControlledCase, original: Range[], next: Range[]) => {
  const before = maskState(row, original);
  const after = maskState(row, next);
  const { lost, gained, damaged, restored } = coverageDelta(row, original, next);
  const newControls = added(before.controls, after.controls);
  const newWhole = added(before.untouched, after.untouched);
  const recoveredWhole = added(after.untouched, before.untouched);
  // An alarm can get worse without increasing the number of alarms.
  const extendedControls = (row.controls ?? []).filter(({ start, end }, index) => {
    if (!before.controls[index]) return false;
    for (let offset = start; offset < end; offset++)
      if (!before.mask[offset] && after.mask[offset]) return true;
    return false;
  }).length;
  return {
    documents: 1,
    clean: Number(!row.gold.length),
    marks: row.gold.length,
    controls: before.controls.length,
    changed: Number(!!(lost || gained || damaged || restored)),
    unsafe: Number(before.unsafe),
    alarms: Number(before.alarm),
    whole: before.untouched.filter(Boolean).length,
    newUnsafe: Number(!before.unsafe && after.unsafe),
    recovered: Number(before.unsafe && !after.unsafe),
    newAlarms: Number(!before.alarm && after.alarm),
    extendedAlarms: Number(before.alarm && damaged > 0),
    extraOnExistingAlarms: before.alarm ? damaged : 0,
    clearedAlarms: Number(before.alarm && !after.alarm),
    newWhole,
    recoveredWhole,
    newWholeDocuments: Number(newWhole > 0),
    recoveredWholeDocuments: Number(recoveredWhole > 0),
    newControls,
    extendedControls,
    extendedControlDocuments: Number(extendedControls > 0),
    clearedControls: added(after.controls, before.controls),
    newControlDocuments: Number(newControls > 0),
    lost,
    gained,
    damaged,
    restored,
    lossDocuments: Number(lost > 0),
    gainDocuments: Number(gained > 0),
    damageDocuments: Number(damaged > 0),
    restoredDocuments: Number(restored > 0),
  };
};

type Counts = ReturnType<typeof secondDelta>;
const add = (counts: Counts, row: Counts) => {
  for (const key of Object.keys(row) as (keyof Counts)[]) counts[key] += row[key];
};

export const secondReport = () => {
  const groups: Record<string, Record<string, Counts>> = {};
  const record = (row: ControlledCase, original: Range[], plans: Record<string, Range[]>) => {
    const keys = ["all", "layout/" + row.format];
    if (row.id.startsWith("transfer/")) keys.push("style/" + row.id.split("/")[3]);
    for (const [plan, ranges] of Object.entries(plans)) {
      const delta = secondDelta(row, original, ranges);
      if (plan.startsWith("late") && (delta.lost || delta.restored))
        throw Error("Union lost an original position in " + row.id);
      for (const key of keys) {
        const group = (groups[key] ??= {});
        if (group[plan]) add(group[plan], delta);
        else group[plan] = { ...delta };
      }
    }
  };
  return { groups, record };
};
