/// <reference types="node" />
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolveConfig } from "../../src/core/config.ts";
import { detect, type scrub } from "../../src/core/engine.ts";
import type { Span } from "../../src/core/types.ts";
import { restore, type Prediction, predict } from "../climb/evaluate.ts";
import { digest } from "../climb/score.ts";
import { remoteCases } from "./remote-cases.ts";
import { replayRuntime } from "./semantic-replay.ts";
import { coverageDelta } from "./coverage-delta.ts";

type Region = { start: number; end: number };
const inside = (s: Region, r: Region) => s.start >= r.start && s.end <= r.end;
const overlaps = (s: Region, r: Region) => s.start < r.end && r.start < s.end;
type Lab = {
  scrub: typeof scrub;
  detect: typeof detect;
  omit: (region: Region | undefined) => void;
};

// Instrument only a disposable copy. By default omit seeds at findRepeats.
// The separate adjacency check disables gap merges before settlement.
export const seedLab = async (disableGlue = false): Promise<Lab> => {
  mkdirSync(".benchmark", { recursive: true });
  const dir = mkdtempSync(".benchmark/seed-lab-");
  cpSync("src/core", dir + "/core", { recursive: true });
  const file = dir + "/core/detect/resolve.ts";
  let code = readFileSync(file, "utf8");
  if (disableGlue) {
    const test = "GLUE.test(input.slice(previous.end, span.start))";
    if (code.split(test).length !== 2) throw Error("Unexpected merge test");
    code = code.replace(test, "false");
  }
  const call = "findRepeats(settledSpans, input, {";
  if (code.split(call).length !== 2) throw Error("Resolver changed");
  const hook = `
let excluded: Range | undefined;
export const omit = (range: Range | undefined) => { excluded = range; };
const keepSeed = (s: Span) => !excluded || s.start < excluded.start || s.end > excluded.end;
`;
  writeFileSync(
    file,
    code.replace(call, "findRepeats(settledSpans.filter(keepSeed), input, {") + hook,
  );
  const { omit } = await import(pathToFileURL(file).href);
  const engine = await import(pathToFileURL(dir + "/core/engine.ts").href);
  return { detect: engine.detect, scrub: engine.scrub, omit };
};

const rows = remoteCases();
const cache = async (backend: string, dir?: string) => {
  const all: Prediction[][] = [];
  if (dir) {
    for (let i = 0; i < rows.length; i += 160) {
      const path = dir + "/remote-" + backend + "-" + i + ".json";
      const { corpus, predictions, preds } = JSON.parse(readFileSync(path, "utf8")) as {
        corpus: string;
        predictions: string;
        preds: Prediction[][];
      };
      if (
        digest(rows.slice(i, i + 160)) !== corpus ||
        digest(preds) !== predictions ||
        preds.length !== 160
      )
        throw Error("Cache mismatch");
      all.push(...preds);
    }
  } else {
    const runtime = await replayRuntime(backend);
    try {
      for (const row of rows) {
        const entries = await predict(row.input, runtime.infer);
        if (!entries) throw Error("Missing inference");
        all.push(entries);
      }
    } finally {
      await runtime.release?.();
    }
  }
  const ref = readFileSync("docs/research/remote-deletions.csv", "utf8")
    .split("\n")
    .find((line) => line.startsWith(backend + ",default,exact,"))!
    .split(",");
  if (digest(all.map((p) => digest(p))) !== ref[18] || digest(rows) !== ref[17])
    throw Error("Different historical panel or predictions");
  return all;
};

const totals = () => ({
  eligible: 0,
  crossing: 0,
  localMasked: 0,
  lostWithoutLocalMask: 0,
  lostWithSameLocalMask: 0,
  localChanged: 0,
  onFull: 0,
  offFull: 0,
  lost: 0,
  gained: 0,
  fullToWhole: 0,
  labels: 0,
  deletions: 0,
  singleLoss: 0,
  sameLoss: 0,
  unionLoss: 0,
  onlyJoint: 0,
});
const ranges = (spans: Span[]) => spans.map((s) => ({ sourceStart: s.start, sourceEnd: s.end }));
const mask = (spans: Span[], mark: Region) =>
  Array.from({ length: mark.end - mark.start }, (_, i) =>
    spans.some((s) => s.start <= mark.start + i && s.end > mark.start + i),
  );
const lost = (before: boolean[], after: boolean[]) => before.map((bit, i) => bit && !after[i]);

const study = async (backend: string, dir?: string) => {
  const engine = await seedLab(),
    config = resolveConfig(),
    predictions = await cache(backend, dir);
  const groups: Record<string, ReturnType<typeof totals>> = {};
  const labels = new Map<string, Set<string>>();
  for (const [i, row] of rows.entries()) {
    const [label, , , relation] = row.id.split("/");
    const group = (groups[relation!] ??= totals());
    const control = row.controls[0]!,
      mark = row.gold[0]!,
      entries = predictions[i]!;
    if (entries.some((s) => overlaps(s, control) && !inside(s, control))) continue;
    const technical = entries.filter((s) => inside(s, control));
    if (!technical.length) continue;
    const context = (list: Prediction[]) => ({
      config,
      semantic: async () => restore(row.input, list),
    });
    const on = await detect(row.input, context(entries));
    engine.omit(undefined);
    if (digest(await engine.detect(row.input, context(entries))) !== digest(on))
      throw Error("Lab changed baseline");
    engine.omit(control);
    const off = await engine.detect(row.input, context(entries));
    if ([...on, ...off].some((s) => overlaps(s, control) && !inside(s, control))) {
      group.crossing++;
      continue;
    }
    group.eligible++;
    const local = (spans: Span[]) => spans.filter((s) => inside(s, control));
    const onMask = mask(on, mark),
      offMask = mask(off, mark);
    // Fix the local mask to the same original selection in both arms,
    // or remove it completely after resolution. Audit the other line.
    for (const fixed of [local(on), []]) {
      for (const spans of [on, off]) {
        const edited = [...spans.filter((s) => !inside(s, control)), ...fixed];
        if (digest(mask(edited, mark)) !== digest(mask(spans, mark)))
          throw Error("Local mask crossed mark");
      }
    }
    group.localMasked += Number(local(on).length > 0);
    group.localChanged += Number(digest(mask(on, control)) !== digest(mask(off, control)));
    const delta = coverageDelta(row, ranges(on), ranges(off));
    group.onFull += Number(onMask.every(Boolean));
    group.offFull += Number(offMask.every(Boolean));
    group.gained += Number(delta.gained > 0);
    group.fullToWhole += Number(onMask.every(Boolean) && !offMask.some(Boolean));
    if (delta.lost) {
      group.lost++;
      group.lostWithoutLocalMask += Number(local(on).length === 0);
      group.lostWithSameLocalMask += Number(
        digest(mask(on, control)) === digest(mask(off, control)),
      );
      const set = labels.get(relation!) ?? new Set<string>();
      labels.set(relation!, set.add(label!));
      group.labels = set.size;
    }
    let any = false;
    for (const entry of technical) {
      const reduced = entries.filter((s) => s !== entry);
      const after = await detect(row.input, context(reduced));
      const loss = lost(onMask, mask(after, mark));
      group.deletions++;
      if (loss.some(Boolean)) {
        any = true;
        group.singleLoss++;
        group.sameLoss += Number(digest(loss) === digest(lost(onMask, offMask)));
      }
    }
    const jointly = await detect(row.input, context(entries.filter((s) => !inside(s, control))));
    if (lost(onMask, mask(jointly, mark)).some(Boolean)) {
      group.unionLoss++;
      if (!any) group.onlyJoint++;
    }
  }
  for (const [relation, group] of Object.entries(groups))
    console.log([backend, relation, ...Object.values(group)].join(","));
};
if (import.meta.main) {
  console.log(["backend", "relation", ...Object.keys(totals())].join(","));
  for (const backend of ["wasm", "demo-wasm"]) await study(backend, process.argv[2]);
}
