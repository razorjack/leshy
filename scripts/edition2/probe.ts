import { registerHooks } from "node:module";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { release } from "node:os";
import { resolveConfig } from "../../src/core/config.ts";
import { scrub } from "../../src/core/engine.ts";
import { report, record } from "../benchmark/score.ts";
import { directory } from "../benchmark/v1/models.ts";
import { digest } from "../climb/score.ts";
import { sources, verifyWeights } from "../climb/identity.ts";
import { hardware, sourceHash } from "../worker/plan.ts";
import { close, select, takeTrace, webVersion, type Mode } from "./runtime.ts";

const models = ["gliner-multi-pii", "gliner-x-small", "baltic", "multilang"] as const;
const id = models.find((name) => name === process.argv[2]);
const run = process.argv[3];
if (!id || !run || !/^[a-z0-9_-]+$/.test(run)) throw Error("Expected model and run name");
const adapters = [
  "../spike/gliner-node.ts",
  "../benchmark/classifier.ts",
  "../benchmark/v1/inference.ts",
].map((path) => new URL(path, import.meta.url).href);
const hook = registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "onnxruntime-node" && adapters.includes(context.parentURL ?? ""))
      return { url: new URL("./runtime.ts", import.meta.url).href, shortCircuit: true };
    return next(specifier, context);
  },
});
const { load } = await import("../benchmark/v1/inference.ts");
const { examples } = await import("../worker/work.ts");
hook.deregister();
const rows = examples("screen");
await verifyWeights(id);
const floor = Number(
  readFileSync("docs/evaluation/v1/runtime.csv", "utf8")
    .split("\n")
    .find((row) => row.startsWith(id + ","))
    ?.split(",")[1],
);
if (!Number.isFinite(floor)) throw Error("Missing floor");
const config = resolveConfig();
const labels = id.startsWith("gliner")
  ? [
      ...new Set(
        config.detectors.flatMap((d) => (d.enabled && d.kind === "semantic" ? d.labels : [])),
      ),
    ]
  : Object.values(JSON.parse(readFileSync(directory(id) + "/config.json", "utf8")).id2label);

const measure = async (mode: Mode) => {
  select(mode);
  const infer = await load(id!, mode === "native2" ? 2 : 1);
  const alone = report(),
    pipeline = report();
  const documents = [];
  for (const row of rows) {
    const spans = (await infer(row.input)).filter((span) => span.score >= floor);
    const calls = takeTrace();
    const result = await scrub(row.input, { config, semantic: async () => spans });
    record(alone, row, spans);
    record(
      pipeline,
      row,
      result.replacements.map(({ sourceStart: start, sourceEnd: end, type }) => ({
        start,
        end,
        type,
      })),
    );
    documents.push({
      calls,
      scores: digest(spans.map((s) => s.score)),
      ranges: digest(spans.map((s) => [s.start, s.end, s.type])),
      outputs: digest(result),
      text: digest(result.output),
    });
  }
  await close();
  const summary = {
    alone: alone.overall,
    pipeline: pipeline.overall,
    calls: documents.reduce((n, d) => n + d.calls.length, 0),
    feeds: digest(documents.map((d) => d.calls.map((c) => c.feeds))),
    logits: digest(documents.map((d) => d.calls.map((c) => c.logits))),
    scores: digest(documents.map((d) => d.scores)),
    ranges: digest(documents.map((d) => d.ranges)),
    outputs: digest(documents.map((d) => d.outputs)),
    text: digest(documents.map((d) => d.text)),
  };
  return { summary, documents };
};

type Measurement = Awaited<ReturnType<typeof measure>>;
const compare = (reference: Measurement, other: Measurement) => {
  if (reference.summary.feeds !== other.summary.feeds) throw Error("Different model inputs");
  const delta = {
    values: 0,
    overOne: 0,
    maxAbs: 0,
    changedLogits: 0,
    changedRanges: 0,
    changedResults: 0,
    changedText: 0,
  };
  for (const [index, before] of reference.documents.entries()) {
    const after = other.documents[index]!;
    delta.changedRanges += Number(before.ranges !== after.ranges);
    delta.changedResults += Number(before.outputs !== after.outputs);
    delta.changedText += Number(before.text !== after.text);
    delta.changedLogits += Number(before.calls.some((c, i) => c.logits !== after.calls[i]!.logits));
    for (const [i, call] of before.calls.entries()) {
      const otherCall = after.calls[i]!;
      if (call.shape !== otherCall.shape) throw Error("Different logit dimensions");
      delta.values += call.values.length;
      for (const [j, value] of call.values.entries()) {
        const difference = Math.abs(value - otherCall.values[j]!);
        delta.maxAbs = Math.max(delta.maxAbs, difference);
        delta.overOne += Number(difference > 1);
      }
    }
  }
  return delta;
};
const paired = async (mode: Mode) => {
  const first = await measure(mode);
  const second = await measure(mode);
  if (digest(first.summary) !== digest(second.summary)) throw Error("Non-repeatable " + mode);
  return first;
};
const native2 = await paired("native2");
const native1 = await paired("native1");
const wasm1 = await paired("wasm1");
const result = {
  id,
  floor,
  labels: digest(labels),
  host: hardware(),
  kernel: release(),
  webVersion,
  source: sourceHash(),
  probe: sources(["scripts/edition2/probe.ts", "scripts/edition2/runtime.ts"]),
  corpus: digest(rows),
  weights: digest(readFileSync("docs/evaluation/v1/models.sha256", "utf8")),
  repeats: 2,
  native2: native2.summary,
  native1: native1.summary,
  wasm1: wasm1.summary,
  threads: compare(native2, native1),
  backend: compare(native1, wasm1),
};
const dir = ".benchmark/edition2/" + run;
mkdirSync(dir, { recursive: true });
writeFileSync(dir + "/" + id + ".json", JSON.stringify(result, null, 2) + "\n", { flag: "wx" });
console.log(id, result.threads, result.backend);
