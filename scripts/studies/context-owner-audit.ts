/// <reference types="node" />
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { resolveConfig } from "../../src/core/config.ts";
import { scrub, detect, type EngineContext } from "../../src/core/engine.ts";
import { styles, unstyled } from "../../src/core/detect/terminal.ts";
import type { ScrubResult, Span } from "../../src/core/types.ts";
import type { Case } from "../climb/data.ts";
import { restore, type Prediction } from "../climb/evaluate.ts";
import { digest } from "../climb/score.ts";
import { nymSmall } from "../climb/predict.ts";
import { verifyWeights } from "../climb/identity.ts";
import { desktopCases, desktopOutcome } from "./desktop-choice.ts";
import { readDesktopPass } from "./desktop-report.ts";
import { desktopNym } from "./nym-config.ts";
import { localReading } from "./local-reading.ts";
import { organizationReading } from "./context-reading.ts";
import { csv } from "./context-report.ts";

const [source, file, ...workers] = process.argv.slice(2);
if (!source || !file) throw Error("Supply baseline source directory and raw worker trace");
const original: typeof import("../../src/core/engine.ts") = await import(
  pathToFileURL(resolve(source, "src/core/engine.ts")).href
);
const pass = readDesktopPass(file);
const rows = desktopCases(pass.suite);
const { trace, traceDigest } = JSON.parse(readFileSync(file, "utf8")) as {
  trace: Prediction[][];
  traceDigest: string;
};
const gliner = pass.model === "gliner-trace";
if (
  (!gliner && pass.model !== "nym-trace") ||
  (gliner && workers.length) ||
  traceDigest !== digest(trace) ||
  trace.length !== rows.length ||
  pass.corpus !== digest(rows)
)
  throw Error("Expected matching GLiNER or Nym trace");
const nym = desktopNym({});
const config = gliner ? resolveConfig() : nym.config;
const alternates = workers.map(readDesktopPass);
for (const worker of alternates)
  if (worker.corpus !== pass.corpus || !["nym-line", "nym-context"].includes(worker.model))
    throw Error("Incompatible supplementary worker");

const measure = () => ({
  documents: 0,
  changedDocuments: 0,
  changedRanges: 0,
  invalid: 0,
  unsafe: 0,
  previousPairs: 0,
  safePairs: 0,
  safeBeforeAgree: 0,
  safeAfterAgree: 0,
  outerGains: 0,
  outerLosses: 0,
  nowAgree: 0,
  nowDiffer: 0,
  stillDiffer: 0,
});
type Counts = ReturnType<typeof measure>;
const pairs = (row: Case, a: ScrubResult, b: ScrubResult, counts: Counts, safe: boolean) => {
  const values = new Map<string, string[]>();
  for (const mark of row.gold) {
    if (mark.type !== "person") continue;
    const value = unstyled(row.input.slice(mark.start, mark.end));
    const visible = (result: ScrubResult) => {
      let cursor = mark.start,
        text = "";
      for (const r of result.replacements) {
        if (r.sourceEnd <= mark.start || r.sourceStart >= mark.end) continue;
        if (r.sourceStart < mark.start || r.sourceEnd > mark.end) return;
        text += row.input.slice(cursor, r.sourceStart) + r.fake;
        cursor = r.sourceEnd;
      }
      return unstyled(text + row.input.slice(cursor, mark.end));
    };
    const x = visible(a),
      y = visible(b);
    if (x === undefined || y === undefined) continue;
    const past = values.get(value);
    if (past) {
      counts.previousPairs++;
      if (safe) {
        counts.safePairs++;
        counts.safeBeforeAgree += Number(past[0] === x);
        counts.safeAfterAgree += Number(past[1] === y);
        for (const index of [0, -1]) {
          const word = (v: string) => v.trim().split(/\s+/u).at(index);
          const old = word(past[0]!) === word(x);
          const next = word(past[1]!) === word(y);
          counts.outerGains += Number(next && !old);
          counts.outerLosses += Number(old && !next);
        }
      }
      if (past[0] === x && past[1] !== y) counts.nowDiffer++;
      if (past[0] !== x && past[1] === y) counts.nowAgree++;
      if (past[0] !== x && past[1] !== y) counts.stillDiffer++;
    } else values.set(value, [x, y]);
  }
};

const audit = async (row: Case, context: EngineContext, counts: Counts, expected?: string) => {
  const { input } = row;
  const before = await original.scrub(input, context);
  const after = await scrub(input, context);
  counts.documents++;
  if (styles(before.output) !== styles(input) || styles(after.output) !== styles(input))
    throw Error("Style changed");
  const baseline = desktopOutcome(row, before);
  if (expected && digest(desktopOutcome(row, after)) !== expected)
    throw Error("Revised worker mismatch " + row.id);
  const valid = !baseline.violations && !baseline.nested;
  counts.invalid += Number(!valid);
  counts.unsafe += Number(valid && Boolean(baseline.unsafeDocuments));
  pairs(row, before, after, counts, valid && !baseline.unsafeDocuments);
  if (digest(before) === digest(after)) return baseline;
  counts.changedDocuments++;
  const prior = await original.detect(input, context),
    updated = await detect(input, context);
  const omitOwner = (spans: Span[]) => spans.map((s) => ({ ...s, name: s.name?.part }));
  if (
    digest(omitOwner(prior)) !== digest(omitOwner(updated)) ||
    before.replacements.length !== after.replacements.length
  )
    throw Error("Range changed " + row.id);
  for (const [i, r] of before.replacements.entries()) {
    const s = after.replacements[i]!;
    if (r.sourceStart !== s.sourceStart || r.sourceEnd !== s.sourceEnd || r.type !== s.type)
      throw Error("Different mapping boundaries");
    if (r.fake === s.fake) continue;
    counts.changedRanges++;
    const old = prior[i]!.name,
      next = updated[i]!.name;
    if (
      !next ||
      old?.of !== "m" + next.of ||
      !row.gold.some((m) => m.type === "person" && m.start <= s.sourceStart && m.end >= s.sourceEnd)
    )
      throw Error("Unexpected mapping " + row.id);
  }
  const metrics = (result: ScrubResult) => {
    const { output: _output, ...record } = desktopOutcome(row, result);
    return record;
  };
  if (digest(metrics(before)) !== digest(metrics(after))) throw Error("Coverage changed " + row.id);
  return baseline;
};
const load = async () => {
  await verifyWeights("nym-small");
  const predict = await nymSmall(1);
  const cache = new Map<string, Span[]>();
  return async (text: string) => {
    if (!cache.has(text)) cache.set(text, nym.select(text, await predict(text)));
    return cache.get(text)!;
  };
};
const local = workers.length ? await load() : undefined;
const results = [];
for (const worker of [pass, ...alternates]) {
  const newPath = process.env.LESHY_REVISED_PREFIX;
  const model = worker.model.replace("nym-trace", "nym-cache").replace("gliner-trace", "gliner");
  const revised = newPath ? readDesktopPass(newPath + "-" + model + ".json") : undefined;
  if (
    revised &&
    (revised.model !== model ||
      revised.corpus !== pass.corpus ||
      revised.records.length !== rows.length)
  )
    throw Error("Different revised worker");
  const salts = [config.salt, "second-study-salt"];
  const totals = salts.map(measure);
  for (const [i, row] of rows.entries()) {
    const sourceSpans = restore(row.input, trace[i]!);
    const primary = gliner ? sourceSpans : nym.select(row.input, sourceSpans);
    const semantic = async (text: string) => (text === row.input ? primary : local!(text));
    let spans = primary;
    if (worker !== pass) {
      if (pass.records[i]!.output === worker.records[i]!.output && !revised) continue;
      spans = await localReading(
        semantic,
        { support: "either", minimum: 0.8, unconditional: 0.98 },
        worker.model === "nym-context" ? organizationReading : undefined,
      )(row.input);
    }
    for (const [j, salt] of salts.entries()) {
      const record = await audit(
        row,
        { config: { ...config, salt }, semantic: async () => spans },
        totals[j]!,
        !j && revised ? digest(revised.records[i]) : undefined,
      );
      if (!j && digest(record) !== digest(worker.records[i]))
        throw Error("Baseline mismatch " + row.id);
    }
  }
  for (const [i, total] of totals.entries())
    results.push({ suite: pass.suite, model: worker.model, salt: salts[i], ...total });
}
csv(results);
