import { strict as assert } from "node:assert";
import { clear, complete, delta, state, type Pair } from "./score.ts";
import type { Incident } from "./input.ts";

interface Change {
  cell: string;
  family: number;
  author: string;
  miss: number;
  alarm: number;
  gained: number;
  lost: number;
}
const estimate = (rows: Change[]) => {
  let miss = 0,
    alarm = 0;
  for (const r of rows) {
    miss += r.miss;
    alarm += r.alarm;
  }
  return [miss / rows.length, alarm / rows.length] as const;
};
const bounds = (values: number[], edge = 0) => {
  values.sort((a, b) => a - b);
  return [values[edge], values[values.length - 1 - edge]];
};
const interval = (rows: Change[]) => {
  const cells = new Map<string, Change[]>();
  for (const row of rows) {
    const cell = cells.get(row.cell) ?? [];
    cell.push(row);
    cells.set(row.cell, cell);
  }
  let seed = 21739;
  const draw = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const draws = Array.from({ length: 2000 }, () => {
    const sample = [];
    for (const cell of cells.values())
      for (let j = 0; j < cell.length; j++) sample.push(cell[Math.floor(draw() * cell.length)]!);
    return estimate(sample);
  });
  const sensitivity = (key: "author" | "family") => {
    const groups = [...new Set(rows.map((r) => r[key]))];
    if (groups.length < 2) return null;
    const variants = groups.map((group) => estimate(rows.filter((r) => r[key] !== group)));
    return [bounds(variants.map((v) => v[0])), bounds(variants.map((v) => v[1]))];
  };
  return {
    mean: estimate(rows),
    interval: [
      bounds(
        draws.map((d) => d[0]),
        50,
      ),
      bounds(
        draws.map((d) => d[1]),
        50,
      ),
    ],
    omitAuthor: sensitivity("author"),
    omitFamily: sensitivity("family"),
    cells: cells.size,
  };
};
export const compare = (cases: Incident[], left: Pair[], right: Pair[]) => {
  assert.equal(cases.length, left.length);
  assert.equal(cases.length, right.length);
  const rows: Change[] = [];
  for (const [index, item] of cases.entries()) {
    const a = left[index]!,
      b = right[index]!;
    if (!complete(a) || !complete(b)) continue;
    const first = clear(a.positive),
      second = clear(b.positive);
    assert(first.length && first.length === second.length);
    const { gained, lost } = delta(
      first.map((t) => t.after).join(""),
      second.map((t) => t.after).join(""),
    );
    const misses = (targets: typeof first) => targets.filter((t) => state(t.after) === 0).length;
    rows.push({
      cell: item.locale + item.family,
      family: item.family,
      author: item.id[0]!,
      miss: (misses(second) - misses(first)) / first.length,
      alarm: Number(b.clean.changed) - Number(a.clean.changed),
      gained,
      lost,
    });
  }
  return {
    pairs: rows.length,
    helped: rows.filter((r) => r.gained && !r.lost).length,
    harmed: rows.filter((r) => r.lost && !r.gained).length,
    mixed: rows.filter((r) => r.lost && r.gained).length,
    unchanged: rows.filter((r) => !r.gained && !r.lost).length,
    gained: rows.reduce((n, r) => n + r.gained, 0),
    lost: rows.reduce((n, r) => n + r.lost, 0),
    estimates: rows.length ? interval(rows) : null,
  };
};
