/// <reference types="node" />
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { resolveConfig, DEFAULT_SALT } from "../../src/core/config.ts";
import { detect, scrub } from "../../src/core/engine.ts";
import { isKnownPerson } from "../../src/core/detect/names.ts";
import { unstyled } from "../../src/core/detect/terminal.ts";
import { digest } from "../climb/score.ts";
import { restore, type Prediction } from "../climb/evaluate.ts";
import { boundaryCases } from "./boundary-capture.ts";
import { boundaryRenderer } from "./boundary-screen.ts";
import { extendKnown } from "./boundary-policy.ts";
import { extensionCases } from "./extension-cases.ts";
import { compare, inspectExpansion, observe } from "./extension-measures.ts";

interface Entry {
  suite?: string;
  i: number;
  input: string;
  original: Prediction[];
  aligned: Prediction[];
}
type Reading = ReturnType<typeof observe>;
export const salts = [DEFAULT_SALT, "extension-validation-2"];
export const panelRows = (suite: string) =>
  suite.startsWith("old-") ? boundaryCases(suite.slice(4)) : extensionCases(suite);
const sum = (values: Record<string, number>, delta: Record<string, number>) => {
  for (const [key, value] of Object.entries(delta)) values[key] = (values[key] ?? 0) + value;
};
const group = () => ({
  values: {} as Record<string, number>,
  frames: new Set<string>(),
  names: new Set<string>(),
  repairedFrames: new Set<string>(),
  repairedNames: new Set<string>(),
});
const main = async () => {
  const [suite, file, out] = process.argv.slice(2);
  assert(suite && file && out);
  const historical = suite.startsWith("old-");
  const rows = panelRows(suite);
  const entries: Entry[] = readFileSync(file, "utf8")
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line))
    .filter((e) => !e.suite || "old-" + e.suite === suite);
  assert.equal(rows.length, entries.length);
  const render = await boundaryRenderer();
  const groups = new Map<string, ReturnType<typeof group>>();
  const checks: { i: number; original: string; candidate: string; changed: boolean }[] = [];
  const outputs: string[][] = [];
  const settings = salts.map((salt) => resolveConfig({ salt }));
  const previous = new Map<string, [Reading, Reading]>();
  const selected = new Set<number>();
  const paired = new Map<
    string,
    { positive: number; control: number; repaired: number; damaged: number }
  >();
  const cells = new Map<string, Record<string, number>>();
  for (const [i, row] of rows.entries()) {
    const entry = entries[i]!;
    assert.equal(entry.i, i);
    assert.equal(entry.input, digest(row.input));
    const semantic = async () => restore(row.input, entry.original);
    const old = await detect(row.input, { config: settings[0]!, semantic });
    const next = extendKnown(row.input, old, restore(row.input, entry.aligned));
    const replacements = next.filter((s, j) => s !== old[j]);
    const changed = replacements.length > 0;
    if (historical && !changed) continue;
    const [frame, index] = row.id.split("/");
    if (changed || (!historical && index === "0")) {
      selected.add(i);
      if (!historical && row.format === "edit") selected.add(i - 1);
      if (!historical && row.format === "block") selected.add(i + 1);
    }
    for (const [j, config] of settings.entries()) {
      const draw = (text: string, spans: typeof old) => render(text, spans, config);
      const before = await draw(row.input, old);
      if (changed || i % 97 === 0)
        assert.deepEqual(before, await scrub(row.input, { config, semantic }));
      const after = changed ? await draw(row.input, next) : before;
      const a = observe(row, before);
      const b = changed ? observe(row, after) : a;
      if (j === 0)
        checks.push({ i, original: a.desktop.output, candidate: b.desktop.output, changed });
      outputs.push([a.desktop.output, b.desktop.output]);
      const pairKey = [frame, index, j].join("/");
      const edit = !historical && row.format === "edit";
      if (!historical && row.format === "block") previous.set(pairKey, [a, b]);
      if (edit) assert(previous.has(pairKey));
      const metrics = compare(row, a, b, edit ? previous.get(pairKey) : undefined);
      if (edit) previous.delete(pairKey);
      assert.equal(metrics.expanded, replacements.length);
      const audit = { offTarget: 0, wrongFake: 0, literal: 0 };
      for (const s of replacements) sum(audit, await inspectExpansion(row, after, s, draw));
      if (!historical && j === 0) {
        const cell = [frame, index, row.format].join("/");
        const counts = paired.get(cell) ?? { positive: 0, control: 0, repaired: 0, damaged: 0 };
        if (row.gold.length) {
          counts.positive += metrics.expanded;
          counts.repaired += metrics.repaired;
        } else {
          counts.control += metrics.expanded;
          counts.damaged += metrics.damaged;
        }
        paired.set(cell, counts);
        const category = [frame, index].join(",");
        const stats = cells.get(category) ?? {};
        const value = a.readings[0]?.value;
        if (value) {
          stats.recognized = +isKnownPerson(value);
          stats.nonLatin = +!/\p{Script=Latin}/u.test(value);
        }
        sum(stats, {
          expanded: metrics.expanded,
          repaired: metrics.repaired,
          partial: metrics.partial,
          damaged: metrics.damaged,
          newEdit: metrics.newEdit,
          newRepeat: metrics.newRepeat,
        });
        cells.set(category, stats);
      }
      for (const format of historical ? ["changed"] : ["all", row.format]) {
        const key = [j, format].join(",");
        const counts = groups.get(key) ?? group();
        sum(counts.values, { ...metrics, ...audit });
        if (!historical && changed) {
          counts.frames.add(frame!);
          counts.names.add(index!);
          if (metrics.repaired) {
            counts.repairedFrames.add(frame!);
            counts.repairedNames.add(index!);
          }
        }
        groups.set(key, counts);
      }
      if (changed && j === 0)
        console.log(
          i,
          row.format,
          replacements.length,
          metrics.repaired,
          metrics.damaged,
          audit.offTarget,
          metrics.newEdit,
          metrics.newRepeat,
          unstyled(row.input).length,
        );
    }
  }
  assert.equal(previous.size, 0);
  if (!historical) {
    assert.equal(paired.size, rows.length / 2);
    assert.equal(cells.size, 480);
    const changedCells = Array.from(cells).filter(([, v]) => v.expanded);
    const both = Array.from(paired.values()).filter((v) => v.repaired && v.damaged);
    const breakdown = Array.from(cells, ([id, stats]) => ({ id, ...stats }));
    writeFileSync(
      out + ".cells.json",
      JSON.stringify({ both: both.length, changed: changedCells.length, breakdown }),
      { flag: "wx" },
    );
  }
  const records = Array.from(groups, ([key, g]) => ({
    key,
    ...g.values,
    frames: g.frames.size,
    names: g.names.size,
    repairedFrames: g.repairedFrames.size,
    repairedNames: g.repairedNames.size,
  }));
  assert(records.length);
  const data = [
    "salt,format," + Object.keys(records[0]!).slice(1).join(","),
    ...records.map((r) => Object.values(r).join(",")),
  ];
  writeFileSync(out + ".csv", data.join("\n") + "\n", { flag: "wx" });
  const subset = checks.filter((c) => selected.has(c.i));
  assert.equal(subset.length, selected.size);
  writeFileSync(
    out + ".check.json",
    JSON.stringify({ suite, corpus: digest(rows), outputs: digest(outputs), subset }),
    { flag: "wx" },
  );
  console.log(suite, rows.length, checks.length, subset.length, digest(outputs));
};
if (import.meta.main) await main();
