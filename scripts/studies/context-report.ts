/// <reference types="node" />
import { readFileSync } from "node:fs";
import userConfig from "../../leshy.config.ts";
import { scrub } from "../../src/core/engine.ts";
import { resolveConfig } from "../../src/core/config.ts";
import { digest } from "../climb/score.ts";
import { restore, type Prediction } from "../climb/evaluate.ts";
import type { Case } from "../climb/data.ts";
import { desktopNym } from "./nym-config.ts";
import { desktopCases, desktopOutcome, type DesktopOutcome } from "./desktop-choice.ts";
import { desktopReport, readDesktopPass } from "./desktop-report.ts";
import { coverageDelta } from "./coverage-delta.ts";
import { stages } from "./paired-stages.ts";

export type Pass = ReturnType<typeof readDesktopPass>;
export const csv = (rows: object[]) => {
  if (!rows.length) throw Error("No records");
  console.log(Object.keys(rows[0]!).join(","));
  for (const row of rows) console.log(Object.values(row).join(","));
};

const source = (r: DesktopOutcome) =>
  r.ranges.map(([sourceStart, sourceEnd]) => ({ sourceStart, sourceEnd }));
export const pairedContext = (
  rows: Case[],
  first: Pass,
  second: Pass,
  indices: [number, number][],
) => {
  const numbers = {
    pairs: indices.length,
    invalidBefore: 0,
    invalidAfter: 0,
    valid: 0,
    positive: 0,
    wholeBefore: 0,
    wholeAfter: 0,
    partialBefore: 0,
    partialAfter: 0,
    newWhole: 0,
    recovered: 0,
    newUnsafe: 0,
    nowSafe: 0,
    newAlarm: 0,
    clearedAlarm: 0,
    alarmBefore: 0,
    alarmAfter: 0,
    newMixed: 0,
    clearedMixed: 0,
    lost: 0,
    gained: 0,
    damaged: 0,
    restored: 0,
  };
  const worse = new Set<string>(),
    better = new Set<string>(),
    worseLayouts = new Set<string>(),
    betterLayouts = new Set<string>();
  for (const [a, b] of indices) {
    const left = rows[a]!,
      right = rows[b]!;
    if (
      left.id.split("/").slice(0, 4).join("/") !== right.id.split("/").slice(0, 4).join("/") ||
      left.gold.length !== right.gold.length ||
      left.gold.length > 1
    )
      throw Error("Different incident");
    const before = first.records[a]!,
      after = second.records[b]!;
    const oldInvalid = Boolean(before.violations || before.nested);
    const newInvalid = Boolean(after.violations || after.nested);
    numbers.invalidBefore += Number(oldInvalid);
    numbers.invalidAfter += Number(newInvalid);
    if (oldInvalid || newInvalid) continue;
    numbers.valid++;
    const [role, layout, value] = left.id.split("/");
    if (!role || !layout || !value) throw Error("Missing context identifiers");
    numbers.positive += left.gold.length;
    numbers.wholeBefore += before.whole;
    numbers.wholeAfter += after.whole;
    numbers.partialBefore += before.partialIndexes.length;
    numbers.partialAfter += after.partialIndexes.length;
    numbers.alarmBefore += before.falseAlarms;
    numbers.alarmAfter += after.falseAlarms;
    if (before.whole < after.whole) {
      numbers.newWhole++;
      worse.add(role + value);
      worseLayouts.add(role + layout);
    }
    if (before.whole > after.whole) {
      numbers.recovered++;
      better.add(role + value);
      betterLayouts.add(role + layout);
    }
    numbers.newUnsafe += Number(before.unsafeDocuments < after.unsafeDocuments);
    numbers.nowSafe += Number(before.unsafeDocuments > after.unsafeDocuments);
    numbers.newAlarm += Number(before.falseAlarms < after.falseAlarms);
    numbers.clearedAlarm += Number(before.falseAlarms > after.falseAlarms);
    const from = source(before),
      to = source(after);
    if (left.gold.length) {
      const old = coverageDelta(left, [], from).visibleDamaged > 0;
      const next = coverageDelta(right, [], to).visibleDamaged > 0;
      numbers.newMixed += Number(next && !old);
      numbers.clearedMixed += Number(old && !next);
    }
    // Only the annotated occurrence has a defined correspondence across positions.
    if (a !== b) {
      const start = left.gold[0]?.start ?? 0;
      const shift = start - (right.gold[0]?.start ?? 0);
      if (left.gold.length) {
        const mark = left.gold[0]!,
          other = right.gold[0]!;
        if (left.input.slice(start, mark.end) !== right.input.slice(other.start, other.end))
          throw Error("Value changed");
        for (let p = start; p < mark.end; p++) {
          const old = before.ranges.some(([x, y]) => x <= p && p < y);
          const next = after.ranges.some(([x, y]) => x <= p - shift && p - shift < y);
          numbers.lost += Number(old && !next);
          numbers.gained += Number(!old && next);
        }
      }
    } else {
      const delta = coverageDelta(left, from, to);
      numbers.lost += delta.lost;
      numbers.gained += delta.gained;
      numbers.damaged += delta.visibleDamaged;
      numbers.restored += delta.visibleRestored;
    }
  }
  const matchedInput = indices.every(([a, b]) => a === b);
  return {
    ...numbers,
    damaged: matchedInput ? numbers.damaged : "",
    restored: matchedInput ? numbers.restored : "",
    worse: worse.size,
    better: better.size,
    worseLayouts: worseLayouts.size,
    betterLayouts: betterLayouts.size,
  };
};

const comparisons = (rows: Case[]) => {
  const comparison = new Map<string, [number, number][]>();
  const byId = new Map(rows.map((r, i) => [r.id, i]));
  for (const [i, row] of rows.entries()) {
    if (row.format === "alone") continue;
    const [length, position, key] = row.format.split("-");
    const join = (name: string, format: string) => {
      const j = byId.get(row.id.slice(0, -row.format.length) + format);
      if (j === undefined) throw Error("Unpaired presentation");
      for (const label of [name, name + "-" + length]) {
        const pairs = comparison.get(label) ?? [];
        pairs.push([j, i]);
        comparison.set(label, pairs);
      }
    };
    if (key === "related") join("wording", length + "-" + position + "-neutral");
    if (position === "late") join("placement", length + "-early-" + key);
    join("embedding", "alone");
  }
  return comparison;
};

export const contextReport = (rows: Case[], baseline: Pass, candidate: Pass) => {
  if (desktopReport(rows, baseline, candidate).baseline.errors || candidate.records.some((r) => !r))
    throw Error("Incomplete comparison");
  const results = [];
  const header = { suite: candidate.suite, model: candidate.model };
  const groups = new Map<string, [number, number][]>();
  for (const [i, row] of rows.entries()) {
    const [length, position, key] = row.format.split("-");
    const [role] = row.id.split("/");
    const labels = ["all", role!, length!, role + "-" + length];
    if (position) labels.push(position, key!, row.format);
    for (const label of labels) {
      const pairs = groups.get(label) ?? [];
      pairs.push([i, i]);
      groups.set(label, pairs);
    }
  }
  for (const [group, indices] of groups)
    results.push({
      ...header,
      from: baseline.model,
      group,
      ...pairedContext(rows, baseline, candidate, indices),
    });
  for (const [group, indices] of comparisons(rows))
    results.push({
      ...header,
      from: candidate.model,
      group,
      ...pairedContext(rows, candidate, candidate, indices),
    });
  return results;
};

const stageCounts = () => ({
  marks: 0,
  adapterWhole: 0,
  policyWhole: 0,
  finalWhole: 0,
  adapterPartial: 0,
  policyPartial: 0,
  finalPartial: 0,
  lostAll: 0,
  recoveredSome: 0,
});
export const checkTrace = async (rows: Case[], file: string, pass: Pass) => {
  const { trace, traceDigest } = JSON.parse(readFileSync(file, "utf8")) as {
    trace: Prediction[][];
    traceDigest: string;
  };
  if (
    !["gliner-trace", "nym-trace"].includes(pass.model) ||
    trace.length !== rows.length ||
    digest(trace) !== traceDigest
  )
    throw Error("Invalid trace");
  const nym = desktopNym(userConfig);
  const groups = new Map<string, ReturnType<typeof stageCounts>>();
  const gliner = pass.model === "gliner-trace";
  for (const [i, row] of rows.entries()) {
    const adapter = restore(row.input, trace[i]!);
    const policy = gliner ? adapter : nym.select(row.input, adapter);
    const result = await scrub(row.input, {
      config: gliner ? resolveConfig(userConfig) : nym.config,
      semantic: async () => policy,
    });
    if (digest(desktopOutcome(row, result)) !== digest(pass.records[i]))
      throw Error("Replay failure " + row.id);
    for (const state of stages(row, adapter, policy, result)) {
      const role = row.id.split("/")[0]!,
        length = row.format.split("-")[0]!;
      for (const label of ["all", role, length, role + "-" + length]) {
        const stats = groups.get(label) ?? stageCounts();
        stats.marks++;
        stats.adapterWhole += Number(state.adapter === "whole");
        stats.policyWhole += Number(state.policy === "whole");
        stats.finalWhole += Number(state.final === "whole");
        stats.adapterPartial += Number(state.adapter === "partial");
        stats.policyPartial += Number(state.policy === "partial");
        stats.finalPartial += Number(state.final === "partial");
        stats.lostAll += Number(state.adapter !== "whole" && state.final === "whole");
        stats.recoveredSome += Number(state.adapter === "whole" && state.final !== "whole");
        groups.set(label, stats);
      }
    }
  }
  return Array.from(groups, ([group, stats]) => ({
    suite: pass.suite,
    model: pass.model,
    group,
    ...stats,
  }));
};

if (import.meta.main) {
  const [mode, reference, ...files] = process.argv.slice(2);
  if (!reference || !files.length || !["paired", "stages"].includes(mode ?? ""))
    throw Error("Expected mode, reference and passes");
  const baseline = readDesktopPass(reference);
  if (!["context-pilot", "context-transfer"].includes(baseline.suite)) throw Error("Unknown panel");
  const rows = desktopCases(baseline.suite);
  const results: object[] = [];
  for (const file of files) {
    const pass = readDesktopPass(file);
    const paired = contextReport(rows, baseline, pass);
    if (mode === "paired") results.push(...paired);
    else results.push(...(await checkTrace(rows, file, pass)));
  }
  csv(results);
}
