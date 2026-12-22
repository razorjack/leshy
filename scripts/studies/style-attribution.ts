/// <reference types="node" />
import assert from "node:assert/strict";
import { install, intervene } from "./repeat-intervention.ts";
import { digest } from "../climb/score.ts";
import type { Prediction } from "../climb/evaluate.ts";
import type { Track } from "./budget-replay.ts";
import { sgrPattern } from "../../src/core/detect/terminalStyle.ts";

const [, out] = process.argv.slice(2);
assert(out);
const verify = install();
const { load, measure } = await import("./style-order-score.ts");
const { save } = await import("./budget-replay.ts");
const { readPanel } = await import("../edition2/panel/input.ts");
const { state, delta } = await import("../edition2/panel/score.ts");
verify();
const { incidents } = readPanel();
const original = load("1;35"),
  opposite = load("35;1");
const positive = (samples: typeof original) =>
  samples.filter((s) => s.row.panel === "public" && !s.row.clean);
const crossed = [positive(original), load("technical"), load("sensitive"), positive(opposite)];
for (const side of crossed) assert.equal(side.length, 96);

type Sample = (typeof original)[number];
const policies = [
  ["original", "default"],
  ["aligned", "default"],
  ["nym", "default"],
  ["aligned", "labels"],
] as const;
type Policy = "default" | "labels";
const cross = async (track: Track, policy: Policy) => {
  const results = [];
  for (const [i, incident] of incidents.entries()) {
    const arms = crossed.map((set) => set[i]!);
    const first = arms[0]!;
    const key = track === "nym" ? "nymShapes" : "glinerShapes";
    const equal = arms.every((arm) => digest(arm.data[key]) === digest(first.data[key]));
    const scores = [];
    for (const arm of arms) {
      assert.deepEqual(
        arm.row.marks.map((m) => [m.start, m.end, m.role]),
        first.row.marks.map((m) => [m.start, m.end, m.role]),
      );
      const own = await measure(arm.row, arm.data, track, policy);
      assert(!own.broken);
      const heldA = await measure(arm.row, first.data, track, policy);
      const heldB = await measure(first.row, arm.data, track, policy);
      scores.push({ own, heldA, heldB });
    }
    for (const [j, m] of first.row.marks.entries()) {
      const [a, t, s, b] = scores.map((score) => score.own.masks[j]!) as [
        string,
        string,
        string,
        string,
      ];
      const diff = delta(a, t);
      results.push({
        track,
        policy,
        i,
        family: incident.family,
        j,
        role: m.role,
        equal: +equal,
        base: a,
        technical: t,
        sensitive: s,
        both: b,
        technicalHeldA: scores[1]!.heldA.masks[j],
        technicalHeldB: scores[1]!.heldB.masks[j],
        ...diff,
        newWhole: +(state(a) > 0 && state(t) === 0),
        recovered: +(state(a) === 0 && state(t) > 0),
        hidden: +(a === b && (a !== t || a !== s)),
        joint: +(a !== b && a === t && a === s),
      });
    }
  }
  return results;
};
const clipped = (text: string, entries: Prediction[]) => {
  const invisible = new Uint8Array(text.length);
  for (const m of text.matchAll(new RegExp("\x1b" + sgrPattern, "g")))
    invisible.fill(1, m.index, m.index + m[0].length);
  return entries.flatMap((span) => {
    let { start, end } = span;
    while (start < end && invisible[start]) start++;
    while (end > start && invisible[end - 1]) end--;
    return start === end ? [] : [{ ...span, start, end }];
  });
};
const replay = async (x: Sample, y: Sample, track: Track) => {
  const raw = x.data[track];
  const entries = clipped(x.row.input, raw);
  assert.deepEqual(entries, clipped(y.row.input, raw));
  const data = { ...x.data, [track]: entries };
  const a = await measure(x.row, x.data, track, "default");
  const b = await measure(y.row, x.data, track, "default");
  const c = await measure(x.row, data, track, "default");
  const d = await measure(y.row, data, track, "default");
  return { a, b, c, d };
};
const edges = async (samples: Sample[], other: Sample[], track: Track, panel: string) => {
  const counts = {
    mentions: 0,
    different: 0,
    afterClip: 0,
    removed: 0,
    newDifferences: 0,
    stableBeforeLoss: 0,
    stableBeforeGain: 0,
    hasRepeat: 0,
    repeatResolved: 0,
    repeatLoss: 0,
    repeatGain: 0,
  };
  for (const [i, x] of samples.entries()) {
    if (x.row.clean || x.row.panel !== panel) continue;
    const y = other[i]!;
    const { a, b, c, d } = await replay(x, y, track);
    for (const [j, m] of x.row.marks.entries()) {
      const before = a.masks[j]!,
        after = b.masks[j]!;
      counts.mentions++;
      const stable = before === after;
      counts.different += Number(!stable);
      counts.afterClip += Number(c.masks[j] !== d.masks[j]);
      counts.removed += Number(!stable && c.masks[j] === d.masks[j]);
      counts.newDifferences += Number(stable && c.masks[j] !== d.masks[j]);
      const change = (p: string, q: string, field: "lost" | "gained") =>
        Number(delta(before, p)[field] > 0 || delta(after, q)[field] > 0);
      if (stable) {
        counts.stableBeforeLoss += change(c.masks[j]!, d.masks[j]!, "lost");
        counts.stableBeforeGain += change(c.masks[j]!, d.masks[j]!, "gained");
      }
      const { input, marks } = x.row;
      const duplicates = marks.filter(
        (t) => t !== m && input.slice(t.start, t.end) === input.slice(m.start, m.end),
      );
      if (duplicates.length !== 1) continue;
      const removed = duplicates[0]!;
      const block = async (row: Sample["row"]) =>
        intervene(
          {
            input: row.input,
            control: { start: 0, end: row.input.length },
            removed,
            restore: false,
            withhold: true,
            crossing: false,
            excluded: 0,
          },
          () => measure(row, x.data, track, "default"),
        );
      const u = (await block(x.row)).masks[j]!;
      const v = (await block(y.row)).masks[j]!;
      if (stable) {
        counts.repeatLoss += change(u, v, "lost");
        counts.repeatGain += change(u, v, "gained");
      } else {
        counts.hasRepeat++;
        counts.repeatResolved += Number(u === v);
      }
    }
  }
  return counts;
};
const observations = [];
for (const [track, policy] of policies) observations.push(...(await cross(track, policy)));
save(out, "crossed", observations);
const probes = [];
for (const panel of ["dev", "public"])
  for (const track of ["aligned", "original"] as const) {
    for (const [source, a, b] of [
      ["A", original, opposite],
      ["B", opposite, original],
    ] as const)
      probes.push({ panel, track, source, ...(await edges(a, b, track, panel)) });
  }
save(out, "edges", probes);
