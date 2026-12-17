import { mkdirSync, writeFileSync, statSync } from "node:fs";
import { basename } from "node:path";
import { gzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { resolveConfig } from "../../../src/core/config.ts";
import { scrub } from "../../../src/core/engine.ts";
import type { Span } from "../../../src/core/types.ts";
import { corpus, type Example, type Gold } from "../corpus.ts";
import { record, report } from "../score.ts";
import { debugCorpus } from "./debug.ts";
import { load, type Inference } from "./inference.ts";
import { backends, directory, type Backend } from "./models.ts";

const id = process.argv[2] as Backend | "rules";
if (id !== "rules" && !Object.hasOwn(backends, id)) throw new Error("Unknown model");
const config = resolveConfig();
const calibration = corpus("calibration");
const fresh = debugCorpus();
const original = corpus("test");
const digest = (examples: Example[]) =>
  createHash("sha256").update(JSON.stringify(examples)).digest("hex");
const bytes =
  id === "rules"
    ? 0
    : backends[id].files.reduce(
        (sum, file) => sum + statSync(directory(id) + "/" + basename(file)).size,
        0,
      );

const calibrate = async (infer: Inference) => {
  const trials = [0.15, 0.25, 0.35, 0.45, 0.55, 0.65, 0.75, 0.85].map((floor) => ({
    floor,
    summary: report(),
  }));
  for (const example of calibration) {
    const spans = await infer(example.input);
    for (const { floor, summary } of trials)
      record(
        summary,
        example,
        spans.filter((span) => span.score >= floor),
      );
  }
  return trials
    .map(({ floor, summary }) => {
      const { sensitive, exposed, excess } = summary.overall;
      const hits = sensitive - exposed;
      return { floor, exposed, excess, f2: (5 * hits) / (4 * sensitive + hits + excess) };
    })
    .sort((a, b) => b.f2 - a.f2);
};

const start = performance.now();
const infer = await load(id);
const loadMs = performance.now() - start;
const trials = await calibrate(infer);
const floor = trials[0]!.floor;
const pipeline = report();
const alone = report();
const legacy = report();
const times: number[] = [];
const raw = [];
const compact = ({ start, end, type }: Gold) => [start, end, type];
const ranges = (items: Awaited<ReturnType<typeof scrub>>["replacements"]) =>
  items.map(({ sourceStart: start, sourceEnd: end, type }) => ({ start, end, type }));
const audit = { partialText: 0, partialSeparators: 0, wholeInOutput: 0 };

const evaluate = async (example: Example) => {
  const { input, gold } = example;
  let spans: Span[] = [];
  const semantic = async () => {
    spans = (await infer(input)).filter((span) => span.score >= floor);
    return spans;
  };
  const before = performance.now();
  const { output, replacements } = await scrub(input, { config, semantic });
  times.push(performance.now() - before);
  const predictions = ranges(replacements);
  record(pipeline, example, predictions);
  record(alone, example, spans);
  const mask = input.split("");
  for (const { start, end } of predictions) mask.fill("", start, end);
  for (const { start, end } of gold) {
    const originalText = input.slice(start, end);
    if (output.includes(originalText)) audit.wholeInOutput++;
    const remaining = mask.slice(start, end).join("");
    if (!remaining || remaining === originalText) continue;
    if (/[\p{L}\p{N}]/u.test(remaining)) audit.partialText++;
    else audit.partialSeparators++;
  }
  return { id: example.id, alone: spans.map(compact), pipeline: predictions.map(compact) };
};

for (const example of fresh) raw.push(await evaluate(example));
const elapsed = times.reduce((a, b) => a + b, 0);
times.sort((a, b) => a - b);
const percentile = (p: number) => times[Math.ceil(times.length * p) - 1];
const runtime = {
  bytes,
  loadMs,
  medianMs: percentile(0.5),
  p95Ms: percentile(0.95),
  charsPerSecond: (fresh.reduce((sum, x) => sum + x.input.length, 0) * 1000) / elapsed,
  peakKiB: process.resourceUsage().maxRSS,
};
console.log(id, floor, pipeline.overall, runtime);
const defaults = async (input: string) => {
  const spans = await infer(input);
  if (!id.startsWith("gliner")) return spans;
  return spans.filter((span) => span.score >= (span.type === "address" ? 0.25 : 0.35));
};
for (const example of original) {
  const { replacements } = await scrub(example.input, { config, semantic: defaults });
  const predictions = ranges(replacements);
  record(legacy, example, predictions);
  raw.push({ id: example.id, legacy: predictions.map(compact) });
}
const hashes = {
  fresh: digest(fresh),
  original: digest(original),
  calibration: digest(calibration),
};
const result = { id, hashes, runtime, trials, audit, pipeline, alone, legacy };
const path = ".benchmark/v1/";
mkdirSync(path, { recursive: true });
writeFileSync(path + id + ".json", JSON.stringify(result));
writeFileSync(
  path + id + ".jsonl.gz",
  gzipSync(raw.map((row) => JSON.stringify(row)).join("\n") + "\n"),
);
