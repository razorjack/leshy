/// <reference types="node" />
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { resolveConfig, type ConfigOverrides } from "../../src/core/config.ts";
import { detect, scrub } from "../../src/core/engine.ts";
import { unstyled } from "../../src/core/detect/terminal.ts";
import type { ScrubResult } from "../../src/core/types.ts";
import { digest } from "../climb/score.ts";
import { restore, type Prediction } from "../climb/evaluate.ts";
import { boundaryRenderer } from "./boundary-screen.ts";
import { salts } from "./extension-replay.ts";
import { separatorCases } from "./separator-cases.ts";
import {
  correct,
  effects,
  manual,
  prefixSignature,
  project,
  touches,
} from "./separator-measures.ts";

type Metrics = ReturnType<typeof effects>;
type Check = {
  i: number;
  original: string;
  candidate: string;
  changed: boolean;
  overrides?: ConfigOverrides;
};
const group = () => ({
  totals: {} as Record<string, number>,
  frames: new Set<string>(),
  names: new Set<string>(),
  lostFrames: new Set<string>(),
  lostNames: new Set<string>(),
});
const groups = new Map<string, ReturnType<typeof group>>();
const record = (key: string, id: string, v: Metrics) => {
  const [frame, index] = id.split("/");
  const g = groups.get(key) ?? group();
  groups.set(key, g);
  for (const [field, n] of Object.entries(v)) g.totals[field] = (g.totals[field] ?? 0) + n;
  if (v.changed) {
    g.frames.add(frame!);
    g.names.add(index!);
  }
  if (v.lost) {
    g.lostFrames.add(frame!);
    g.lostNames.add(index!);
  }
};

const [author, dir] = process.argv.slice(2);
assert(author && dir);
const suite = "separator-" + author;
const rows = separatorCases(author);
const entries = readFileSync(join(dir, author + ".jsonl"), "utf8")
  .trim()
  .split("\n");
assert.equal(rows.length, entries.length);
const render = await boundaryRenderer();
const checks: Check[] = [];
const selected = new Set<number>();
const actions: Check[] = [];
const prior = new Map<number, string[]>();
const results: string[][] = [];
const examples = new Set<string>();
const mapping = salts.map(() => new Map<string, Set<string>>());
const settings = salts.map((salt) => resolveConfig({ salt }));
const check = (i: number, original: ScrubResult, candidate: ScrubResult): Check => ({
  i,
  original: digest(original),
  candidate: digest(candidate),
  changed: original.output !== candidate.output,
});

for (const [i, row] of rows.entries()) {
  const entry = JSON.parse(entries[i]!) as { i: number; input: string; original: Prediction[] };
  const { input, format, id } = row;
  assert.equal(entry.i, i);
  assert.equal(entry.input, digest(input));
  const predictions = restore(input, entry.original);
  const semantic = async () => predictions;
  const old = await detect(input, { config: settings[0]!, semantic });
  for (const [salt, config] of settings.entries()) {
    const original = await render(input, old, config);
    const { candidate, moved, next } = project(input, old, original, []);
    if (moved.length || i % 97 === 0)
      assert.deepEqual(original, await scrub(input, { config, semantic }));
    const values = effects(row, original, candidate);
    const base = check(i, original, candidate);
    results.push([base.original, base.candidate]);
    if (!salt) {
      checks.push(base);
      if (moved.length) {
        selected.add(i);
        if (format === "block") selected.add(i + 1);
        if (format === "edit") selected.add(i - 1);
      }
    }
    if (format === "block" || format === "edit") {
      const pair = [prefixSignature(row, original), prefixSignature(row, candidate)];
      if (format === "block") prior.set(salt, pair);
      else {
        const previous = prior.get(salt)!;
        const a = previous[0] !== pair[0],
          b = previous[1] !== pair[1];
        values.baselineEdit = +a;
        values.newEdit = +(!a && b);
        values.resolvedEdit = +(a && !b);
        prior.delete(salt);
      }
    }
    for (const j of moved) {
      const s = next[j]!,
        hit = old[j]!,
        fake = candidate.replacements[j]!.fake;
      const direct = await render(s.text, [{ ...s, start: 0, end: s.text.length }], config);
      values.directDifferent += +(direct.replacements[0]!.fake !== fake);
      const map = mapping[salt]!;
      const fakes = map.get(s.text) ?? new Set<string>();
      fakes.add(fake);
      map.set(s.text, fakes);
      const rerun = async (overrides: ConfigOverrides) => {
        const pass = await correct(input, predictions, { ...overrides, salt: config.salt });
        if (!salt) actions.push({ ...check(i, pass.original, pass.candidate), overrides });
        return pass;
      };
      const full = await rerun({ keep: [hit.text] });
      const shown = await rerun({ keep: [s.text] });
      const redact = await rerun({ redact: [s.text] });
      const oldFailed = touches(full.original, s);
      const shownFailed = touches(shown.candidate, s);
      const ownerFailed = touches(full.candidate, s);
      values.ownerKeepFailed += +ownerFailed;
      values.newOwnerFailures += +(!oldFailed && ownerFailed);
      values.oldKeepFailed += +oldFailed;
      values.shownKeepFailed += +shownFailed;
      values.newKeepFailed += +(!oldFailed && shownFailed);
      values.redactFailed += +!manual(redact.candidate, s);
      // Retrospective checks on the exceptions to the Keep regression.
      const exact = predictions.some((p) => p.start === s.start && p.end === s.end);
      const outside = !row.gold.some((g) => g.start < s.start && g.end > hit.start);
      values.exactPrediction += +exact;
      values.exactKeepFailed += +(exact && shownFailed);
      values.externalKeepFailed += +(outside && shownFailed);
      if (next.some((n, k) => n.text === s.text && candidate.replacements[k]!.fake !== fake))
        values.conflictingDocuments = 1;
      if (!salt)
        for (const issue of [
          "lost",
          "newKeepFailed",
          "newEdit",
          "redactFailed",
          "directDifferent",
        ] as const) {
          if (values[issue] && !examples.has(issue)) {
            examples.add(issue);
            console.log(issue, id, JSON.stringify([unstyled(hit.text), unstyled(s.text), fake]));
          }
        }
    }
    const [frame, , role] = id.split("/");
    for (const sub of ["all", role, format, "layout-" + frame])
      record([salt, sub].join(","), id, values);
    if (values.changed) record([salt, "changed"].join(","), id, values);
  }
  if ((i + 1) % 1536 === 0) console.log(i + 1);
}
assert.equal(prior.size, 0);
const aggregates = Array.from(groups, ([key, g]) => ({
  key,
  ...g.totals,
  frames: g.frames.size,
  names: g.names.size,
  lostFrames: g.lostFrames.size,
  lostNames: g.lostNames.size,
}));
const csv = [
  "salt,group," + Object.keys(aggregates[0]!).slice(1).join(","),
  ...aggregates.map((r) => Object.values(r).join(",")),
];
const save = (name: string, text: string) =>
  writeFileSync(join(dir, name), text + "\n", { flag: "wx" });
save(author + ".csv", csv.join("\n"));
const summary = {
  suite,
  corpus: digest(rows),
  pairedOutputs: digest(results),
  mappings: mapping.map((m) => ({
    highlights: m.size,
    multiple: Array.from(m.values()).filter((f) => f.size > 1).length,
  })),
};
// Group corrections by input to retain the worker cache. Keep block,
// edit and undo adjacent before either partner receives a correction.
const byIndex = new Map<number, Check[]>();
for (const action of actions) {
  const list = byIndex.get(action.i) ?? [];
  list.push(action);
  byIndex.set(action.i, list);
}
const subset: Check[] = [];
for (const i of Array.from(selected).sort((a, b) => a - b)) {
  subset.push(checks[i]!);
  const format = rows[i]!.format;
  if (format === "block") continue;
  if (format === "edit") subset.push(...(byIndex.get(i - 1) ?? []));
  subset.push(...(byIndex.get(i) ?? []));
}
save(suite + ".check.json", JSON.stringify({ ...summary, subset }));
save(author + "-summary.json", JSON.stringify(summary, null, 2));
console.log(author, selected.size, actions.length);
