/// <reference types="node" />
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import userConfig from "../../leshy.config.ts";
import { resolveConfig } from "../../src/core/config.ts";
import { scrub } from "../../src/core/engine.ts";
import type { Case } from "../climb/data.ts";
import { restore, type Prediction } from "../climb/evaluate.ts";
import { digest } from "../climb/score.ts";
import { predictions } from "./coordinate-capture.ts";
import { desktopCases, desktopOutcome } from "./desktop-choice.ts";

type Mark = Case["gold"][number];
type Range = { start: number; end: number };
const mask = (input: string, spans: Range[]) => {
  const covered = new Uint8Array(input.length);
  for (const s of spans) covered.fill(1, s.start, s.end);
  return covered;
};
// Recount from source masks without the paired scorer. A surviving word
// here means one uninterrupted run of letters and digits inside the mark.
const state = (input: string, m: Mark, covered: Uint8Array) => {
  let seen = 0,
    total = 0,
    intact = 0;
  for (const match of input.slice(m.start, m.end).matchAll(/[\p{L}\p{N}]+/gu)) {
    const start = m.start + match.index;
    const run = covered.subarray(start, start + match[0].length);
    if (!run.some(Boolean)) intact++;
    seen += run.reduce((a, b) => a + b, 0);
    total += run.length;
  }
  assert(total > 0);
  return seen === 0 ? "whole" : seen === total ? "covered" : intact ? "word" : "fragment";
};
const blank = () => ({
  marks: 0,
  adapterWhole: 0,
  adapterPartial: 0,
  whole: 0,
  partial: 0,
  partialWithWord: 0,
  covered: 0,
  lost: 0,
  gained: 0,
  desktopOnly: 0,
  sourceOnly: 0,
});
const accumulate = (
  t: ReturnType<typeof blank>,
  adapter: string,
  final: string,
  desktop: boolean,
) => {
  t.marks++;
  t.adapterWhole += +(adapter === "whole");
  t.adapterPartial += +(adapter === "word" || adapter === "fragment");
  t.whole += +(final === "whole");
  t.partial += +(final === "word" || final === "fragment");
  t.partialWithWord += +(final === "word");
  t.covered += +(final === "covered");
  t.lost += +(adapter !== "whole" && final === "whole");
  t.gained += +(adapter === "whole" && final !== "whole");
  t.desktopOnly += +(desktop && final !== "whole");
  t.sourceOnly += +(!desktop && final === "whole");
};
const table = (path: string) => {
  const [header, ...lines] = readFileSync(path, "utf8").trim().split("\n");
  const fields = header!.split(",");
  return lines.map((line) => Object.fromEntries(line.split(",").map((v, i) => [fields[i]!, v])));
};
const main = async () => {
  const [suite, gFile, nFile, capture, prefix] = process.argv.slice(2);
  if (!suite || !gFile || !nFile || !capture || !prefix)
    throw Error("Expected suite, G and N traces, capture and output prefix");
  const rows = desktopCases(suite);
  const g = predictions(gFile, suite, "gliner"),
    n = predictions(nFile, suite, "nym");
  const entries: { input: string; aligned: Prediction[] }[] = readFileSync(capture, "utf8")
    .trim()
    .split("\n")
    .map((line) => JSON.parse(line));
  assert.equal(entries.length, rows.length);
  const config = resolveConfig(userConfig);
  const totals = new Map<string, ReturnType<typeof blank>>();
  const outputs: string[] = [];
  const lost = new Map<string, Set<string>>();
  const leading = new Map<string, number>();
  const outcomes: Record<string, number> = {};
  const tally = (key: string) => {
    outcomes[key] = (outcomes[key] ?? 0) + 1;
  };
  for (const [i, row] of rows.entries()) {
    const entry = entries[i]!;
    assert.equal(entry.input, digest(row.input));
    const result = await scrub(row.input, {
      config,
      semantic: async () => restore(row.input, entry.aligned),
    });
    const aligned = desktopOutcome(row, result);
    outputs.push(aligned.output);
    const original = g.records[i]!,
      nym = n.records[i]!;
    const opaqueId = row.id.split("/")[1]!;
    for (const [arm, spans, record] of [
      ["original", g.trace[i]!, original],
      ["aligned", entry.aligned, aligned],
      ["nym", n.trace[i]!, nym],
    ] as const) {
      const before = mask(row.input, spans),
        after = mask(
          row.input,
          record.ranges.map(([start, end]) => ({ start, end })),
        );
      for (const [j, m] of row.gold.entries()) {
        const a = state(row.input, m, before),
          b = state(row.input, m, after);
        for (const role of ["all", m.type]) {
          const key = [row.format, arm, role].join(",");
          const t = totals.get(key) ?? blank();
          accumulate(t, a, b, record.wholeIndexes.includes(j));
          totals.set(key, t);
        }
        if (row.format !== "block") continue;
        const remember = (reason: string) => {
          const set = lost.get(reason) ?? new Set<string>();
          set.add(opaqueId);
          lost.set(reason, set);
        };
        if (a !== "whole" && b === "whole") {
          remember(arm + "Loss");
          if (arm === "original") {
            const hits = spans.filter((s) => s.start === m.start - 1 && s.end > m.start);
            const c = row.input[m.start - 1]!;
            const key = hits.length && /["[\]{}<>]/.test(c) ? c : "other";
            leading.set(key, (leading.get(key) ?? 0) + 1);
          }
        }
        if (a === "whole" && b !== "whole") remember(arm + "Gain");
        if (arm !== "aligned") continue;
        const old = state(
          row.input,
          m,
          mask(
            row.input,
            original.ranges.map(([start, end]) => ({ start, end })),
          ),
        );
        if (old === "whole" && state(row.input, m, mask(row.input, g.trace[i]!)) !== "whole")
          tally("originalLossTo-" + b);
        if (
          b !== "whole" &&
          record.wholeIndexes.includes(j) &&
          result.output.includes(row.input.slice(m.start, m.end))
        )
          tally("desktopOnlyWithLiteral");
        if (old !== "whole" && b === "whole") {
          remember("newWhole");
          const plain = rows[i - 1]!;
          assert.equal(plain.id, row.id.replace(/block$/, "plain"));
          const ranges = g.records[i - 1]!.ranges.map(([start, end]) => ({ start, end }));
          const counterpart = state(plain.input, plain.gold[j]!, mask(plain.input, ranges));
          const colon = row.input[m.end] === ":" ? "colon" : "other";
          tally(["newWhole", old, m.type, colon, "plain", counterpart].join("-"));
        }
        if (old === "whole" && b !== "whole") remember("clearedWhole");
        if (old === "covered" && b !== "covered") remember("newIncomplete");
        if (old !== "covered" && b === "covered") remember("clearedIncomplete");
      }
    }
  }
  const arms = table(prefix + "-arms.csv");
  const columns = [
    "marks",
    "adapterWhole",
    "adapterPartial",
    "whole",
    "partial",
    "covered",
    "lost",
    "gained",
  ] as const;
  for (const [key, t] of totals) {
    if (!key.endsWith(",all")) continue;
    const row = arms.find((r) => [r.format, r.arm, "all"].join(",") === key)!;
    for (const c of columns) assert.equal(t[c], Number(row[c]), key + " " + c);
  }
  const lines = Array.from(totals, ([key, t]) => [key, ...Object.values(t)].join(","));
  writeFileSync(
    prefix + "-roles.csv",
    ["format,arm,role," + Object.keys(blank()).join(","), ...lines, ""].join("\n"),
  );
  const audit = {
    alignedOutputs: digest(outputs),
    blockIncidents: Object.fromEntries(Array.from(lost, ([k, v]) => [k, v.size])),
    leading: Object.fromEntries(leading),
    outcomes,
  };
  writeFileSync(prefix + "-audit.json", JSON.stringify(audit, null, 2) + "\n");
  console.log(audit);
};
if (import.meta.main) await main();
