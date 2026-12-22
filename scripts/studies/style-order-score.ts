/// <reference types="node" />
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { styles, unstyled } from "../../src/core/detect/terminal.ts";
import { digest } from "../climb/score.ts";
import { verifyEdits } from "../edition2/application.ts";
import { state, delta } from "../edition2/panel/score.ts";
import { fittedPolicy, resolveBudget, save, type Track } from "./budget-replay.ts";
import { pairs, variant, filename, type Observed } from "./style-order.ts";

const [dir, out] = process.argv.slice(2);
if (import.meta.main) assert(dir && out);
const filter = fittedPolicy("docs/research/budgets");
export const load = (code: string) => {
  assert(dir);
  const rows = variant(code);
  const batch = JSON.parse(readFileSync(filename(dir, code), "utf8")) as {
    data: Observed[];
    corpus: string;
    hash: string;
  };
  assert.equal(batch.corpus, digest(rows));
  assert.equal(batch.hash, digest(batch.data));
  assert.equal(batch.data.length, rows.length);
  return rows.map((row, i) => ({ row, data: batch.data[i]!, i }));
};
type Sample = ReturnType<typeof load>[number];
type Policy = "labels" | "default";
export const measure = async (row: Sample["row"], data: Observed, track: Track, policy: Policy) => {
  const entries = filter(data[track], track, policy);
  const { result } = await resolveBudget(row, track, entries);
  verifyEdits(row.input, result);
  const bits = new Uint8Array(row.input.length);
  for (const edit of result.replacements) bits.fill(1, edit.sourceStart, edit.sourceEnd);
  const masks = row.marks.map((m) => {
    const value = row.input.slice(m.start, m.end);
    const mask = [...value.matchAll(/[\p{L}\p{N}]/gu)]
      .map((match) => {
        const start = m.start + match.index;
        return bits.subarray(start, start + match[0].length).includes(0) ? "0" : "1";
      })
      .join("");
    assert(mask);
    return mask;
  });
  return {
    masks,
    alarm: row.clean && row.input !== result.output,
    broken: styles(row.input) !== styles(result.output),
    visible: digest(unstyled(result.output)),
    result: digest(result),
    raw: result,
  };
};
export const replay = async (x: Sample, y: Sample, track: Track, policy: Policy) => {
  assert.equal(x.row.input.length, y.row.input.length);
  assert.deepEqual(x.row.marks, y.row.marks);
  assert.equal(x.row.clean, x.i % 2 === 1);
  const a = await measure(x.row, x.data, track, policy);
  const b = await measure(y.row, y.data, track, policy);
  const ab = await measure(y.row, x.data, track, policy);
  const ba = await measure(x.row, y.data, track, policy);
  const key = track === "nym" ? "nymShapes" : "glinerShapes";
  const equal = digest(x.data[key]) === digest(y.data[key]);
  const marks = x.row.marks.map((m, j) => {
    const left = a.masks[j]!,
      right = b.masks[j]!;
    return {
      role: m.role,
      from: state(left),
      to: state(right),
      changed: left !== right,
      heldA: left !== ab.masks[j],
      heldB: right !== ba.masks[j],
      ...delta(left, right),
    };
  });
  return { a, b, ab, ba, marks, equal, clean: x.row.clean, index: Math.floor(x.i / 2) };
};
type Trial = Awaited<ReturnType<typeof replay>>;
export const summarize = (trials: Trial[], role: string) => {
  const hits = trials
    .map((t) => ({ ...t, marks: t.marks.filter((m) => role === "all" || m.role === role) }))
    .filter((t) => t.marks.length);
  const marks = hits.flatMap((t) => t.marks);
  const changed = hits.filter((t) => t.marks.some((m) => m.changed));
  return {
    role,
    mentions: marks.length,
    incidents: hits.length,
    fullA: marks.filter((m) => m.from === 2).length,
    fullB: marks.filter((m) => m.to === 2).length,
    wholeA: marks.filter((m) => m.from === 0).length,
    wholeB: marks.filter((m) => m.to === 0).length,
    newWhole: marks.filter((m) => m.from !== 0 && m.to === 0).length,
    recovered: marks.filter((m) => m.from === 0 && m.to !== 0).length,
    lost: marks.reduce((s, m) => s + m.lost, 0),
    gained: marks.reduce((s, m) => s + m.gained, 0),
    affected: changed.length,
    changed: marks.filter((m) => m.changed).length,
    equalShapes: hits.filter((t) => t.equal).length,
    affectedEqual: changed.filter((t) => t.equal).length,
    changedEqual: changed
      .filter((t) => t.equal)
      .flatMap((t) => t.marks)
      .filter((m) => m.changed).length,
    heldA: marks.filter((m) => m.heldA).length,
    heldB: marks.filter((m) => m.heldB).length,
  };
};
export const documents = (trials: Trial[]) => {
  const controls = trials.filter((t) => t.clean);
  const alarm = (t: Trial) => t.a.alarm !== t.b.alarm;
  const hit = (t: Trial) => t.marks.some((m) => m.changed) || alarm(t);
  return {
    controls: controls.length,
    alarmsA: controls.filter((t) => t.a.alarm).length,
    alarmsB: controls.filter((t) => t.b.alarm).length,
    newAlarm: controls.filter((t) => !t.a.alarm && t.b.alarm).length,
    cleared: controls.filter((t) => t.a.alarm && !t.b.alarm).length,
    affectedPairs: new Set(trials.filter(hit).map((t) => t.index)).size,
    heldAlarms: controls.filter((t) => t.a.alarm !== t.ab.alarm || t.b.alarm !== t.ba.alarm).length,
    stylesA: trials.filter((t) => t.a.broken).length,
    stylesB: trials.filter((t) => t.b.broken).length,
    visible: trials.filter((t) => t.a.visible !== t.b.visible).length,
    heldVisible: trials.filter((t) => t.a.visible !== t.ab.visible || t.b.visible !== t.ba.visible)
      .length,
    digestA: digest(trials.map((t) => t.a.result)),
    digestB: digest(trials.map((t) => t.b.result)),
  };
};
if (import.meta.main) {
  assert(out);
  const totals = [],
    byRole = [];
  for (const [left, right] of pairs) {
    const a = load(left),
      b = load(right);
    for (const panel of ["dev", "public"]) {
      for (const [track, policy] of [
        ["original", "default"],
        ["aligned", "default"],
        ["nym", "default"],
        ["aligned", "labels"],
      ] as const) {
        const trials: Trial[] = [];
        for (const x of a)
          if (x.row.panel === panel) trials.push(await replay(x, b[x.i]!, track, policy));
        const settings = { panel, left, right, track, policy };
        totals.push({ ...settings, ...summarize(trials, "all"), ...documents(trials) });
        for (const role of ["person", "org", "address"]) {
          const summary = summarize(trials, role);
          if (summary.mentions) byRole.push({ ...settings, ...summary });
        }
      }
    }
  }
  save(out, "order", totals);
  save(out, "roles", byRole);
}
