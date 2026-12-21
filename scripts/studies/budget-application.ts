/// <reference types="node" />
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { inputs, finalScore, type Final } from "../edition2/application.ts";
import type { ApplicationReport } from "../edition2/application-collect.ts";
import { state, delta } from "../edition2/panel/score.ts";
import { fittedPolicy, resolveBudget, save } from "./budget-replay.ts";
import { capture, type BudgetPredictions } from "./budget-capture.ts";
import { digest } from "../climb/score.ts";

const [file, mode] = process.argv.slice(2);
assert(file);
const panel = inputs().panel;
const rows = panel.flatMap(({ view, rows }) =>
  rows.map((row, i) => ({ ...row, id: view + "/" + i, view })),
);
const summarize = (
  scores: Final[],
  samples: { row: (typeof rows)[number] }[],
  ref: ApplicationReport["tracks"][number]["panel"][number],
  nym: ApplicationReport["tracks"][number]["panel"][number],
) => {
  const targets = scores.flatMap((score, i) => {
    const marks = samples[i]!.row.marks.filter((m) => m.role !== "tech");
    return score.targets.flatMap((t, j) => {
      const mark = marks[j]!;
      if (mark.ambiguous) return [];
      const previous = ref.rows[i]!.targets[j]!.after;
      return [
        {
          role: mark.role,
          level: state(t.after),
          prior: state(previous),
          challenger: state(nym.rows[i]!.targets[j]!.after),
          ...delta(previous, t.after),
        },
      ];
    });
  });
  assert.equal(targets.length, 139);
  const roles = (role: string, level: number) =>
    targets.filter((t) => t.role === role && t.level === level).length;
  const positions = (field: "lost" | "gained") => targets.reduce((sum, t) => sum + t[field], 0);
  const pairs = { CC: 0, CP: 0, CW: 0, PC: 0, PP: 0, PW: 0, WC: 0, WP: 0, WW: 0 };
  const code = ["W", "P", "C"] as const;
  for (const t of targets) pairs[`${code[t.level]!}${code[t.challenger]!}`]++;
  return {
    whole: targets.filter((t) => t.level === 0).length,
    partial: targets.filter((t) => t.level === 1).length,
    full: targets.filter((t) => t.level === 2).length,
    alarms: scores.filter((s, i) => samples[i]!.row.side === "clean" && s.changed).length,
    damage: scores.reduce(
      (sum, s, i) => sum + (samples[i]!.row.side === "positive" ? s.damaged : 0),
      0,
    ),
    personWhole: roles("person", 0),
    orgWhole: roles("org", 0),
    addressWhole: roles("address", 0),
    addressPartial: roles("address", 1),
    lost: positions("lost"),
    gained: positions("gained"),
    newWhole: targets.filter((t) => t.level === 0 && t.prior !== 0).length,
    recovered: targets.filter((t) => t.level !== 0 && t.prior === 0).length,
    ...pairs,
  };
};
const replay = async (dir: string, data: BudgetPredictions[]) => {
  const { report, checksum }: { report: ApplicationReport; checksum: string } = JSON.parse(
    gunzipSync(readFileSync("docs/evaluation/v2/application.json.gz")).toString(),
  );
  assert.equal(digest(report), checksum);
  const filter = fittedPolicy(dir);
  const summary = [];
  for (const track of ["original", "aligned", "nym"] as const) {
    for (const policy of track === "nym" ? ["default"] : ["default", "shared", "labels"]) {
      for (const { view } of panel) {
        const results = [];
        const samples = rows.flatMap((row, i) => (row.view === view ? [{ row, i }] : []));
        for (const { row, i } of samples) {
          const entries = filter(data[i]![track], track, policy);
          const { result } = await resolveBudget(row, track, entries);
          results.push(result);
        }
        const ref = report.tracks
          .find((t) => t.model === (track === "nym" ? "nym" : "gliner"))!
          .panel.find((p) => p.view === view)!;
        const scores = results.map((result, i) => finalScore(samples[i]!.row, result));
        const nym = report.tracks
          .find((t) => t.model === "nym")!
          .panel.find((p) => p.view === view)!;
        if (policy === "default" && track !== "aligned") {
          assert.deepEqual(
            scores.map(({ text: _text, ...record }) => record),
            ref.rows,
          );
          assert.equal(digest(results), ref.outputs);
        }
        summary.push({
          track,
          policy,
          view,
          ...summarize(scores, samples, ref, nym),
          outputs: digest(results),
        });
      }
    }
  }
  save(dir, "application", summary);
};
if (mode === "capture") {
  const batch = await capture(rows);
  writeFileSync(file, JSON.stringify({ ...batch, hash: digest(batch.data) }), { flag: "wx" });
  console.log(batch.corpus, digest(batch.data));
} else {
  const batch = JSON.parse(readFileSync(file, "utf8")) as {
    corpus: string;
    hash: string;
    data: BudgetPredictions[];
  };
  assert.equal(batch.corpus, digest(rows));
  assert.equal(batch.hash, digest(batch.data));
  assert.equal(batch.data.length, rows.length);
  assert(mode);
  await replay(mode, batch.data);
}
