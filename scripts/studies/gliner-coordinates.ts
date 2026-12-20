/// <reference types="node" />
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { Tokenizer } from "@huggingface/tokenizers";
import { resolveConfig } from "../../src/core/config.ts";
import { glinerTokenizer } from "../../src/core/detect/semantic/tokenizer.ts";
import { models } from "../../src/core/detect/semantic/models.ts";
import { SpanProcessor } from "../../src/core/detect/semantic/gliner/processor.ts";
import { scrub } from "../../src/core/engine.ts";
import { verifyWeights } from "../climb/identity.ts";
import { digest } from "../climb/score.ts";
import { restore, type Prediction } from "../climb/evaluate.ts";
import { join } from "node:path";
import { styles } from "../../src/core/detect/terminal.ts";
import { desktopCases, desktopOutcome, type DesktopOutcome } from "./desktop-choice.ts";
import type { Case } from "../climb/data.ts";
import * as ort from "onnxruntime-node";
import { SpanDecoder } from "../../src/core/detect/semantic/gliner/decoder.ts";
import { Gliner } from "../../src/core/detect/semantic/gliner/runtime.ts";
import type { OrtSession } from "../../src/core/detect/semantic/gliner/types.ts";

const config = resolveConfig();
const name = "gliner-x-small";
const spec = models[name]!;
const labels = [
  ...new Set(config.detectors.flatMap((d) => (d.enabled && d.kind === "semantic" ? d.labels : []))),
];
const data = (file: string) =>
  JSON.parse(readFileSync("public/models/" + name + "/" + file, "utf8"));
const tokenizer = glinerTokenizer(
  new Tokenizer(data(spec.files.tokenizer), data(spec.files.tokenizerConfig)),
  spec.tokenizerStyle,
);
const processor = new SpanProcessor(spec, tokenizer);

const decoder = new SpanDecoder(spec);
const classify = (start: number, end: number, score: number, label: string): Prediction[] => {
  const detector = config.detectors.find(
    (d) => d.enabled && d.kind === "semantic" && d.labels.includes(label),
  );
  if (detector?.kind !== "semantic" || score < (detector.threshold ?? config.semantic.threshold))
    return [];
  return [{ start, end, score, type: detector.type, detector: detector.id }];
};

const coordinates = (text: string) => {
  const b = processor.prepareBatch([text], labels);
  if (b.textLengths[0]! > 250) throw Error("Expected one GLiNER window");
  const starts = b.batchWordsStartIdx[0]!,
    ends = b.batchWordsEndIdx[0]!;
  const kept = b.batchTokens[0]!.flatMap((word, i) => (tokenizer.encode(word).length ? [i] : []));
  if (kept.length !== b.wordsMasks[0]!.filter(Boolean).length) throw Error("Word mask mismatch");
  // Keep the entire output grid fixed. Change only which source offsets
  // correspond to an encoded word, before overlap resolution.
  const decode = (logits: ArrayLike<number>, aligned: boolean) =>
    decoder
      .decode({
        batchSize: 1,
        inputLength: starts.length,
        entityCount: labels.length,
        texts: [text],
        charStartOffsets: [aligned ? kept.map((i) => starts[i]!) : starts],
        charEndOffsets: [aligned ? kept.map((i) => ends[i]!) : ends],
        idToClass: b.idToClass,
        modelOutput: logits,
        threshold: 0.25,
      })[0]!
      .flatMap(([, start, end, label, score]) => classify(start, end, score, label));
  const tensors = digest([
    b.inputsIds,
    b.attentionMasks,
    b.wordsMasks,
    b.textLengths,
    b.spanIdxs,
    b.spanMasks,
  ]);
  return { decode, tensors, dropped: starts.length - kept.length };
};

const group = () => ({
  pairs: 0,
  plainUnsafe: 0,
  frontUnsafe: 0,
  backUnsafe: 0,
  alignedUnsafe: 0,
  changedOffsets: 0,
  trailingDifferences: 0,
  newlyUnsafe: 0,
  resolvedUnsafe: 0,
  newAlarm: 0,
  clearedAlarm: 0,
  frontAlarm: 0,
  backAlarm: 0,
  alignedAlarm: 0,
});
type Counts = ReturnType<typeof group>;
const score = async (row: Case, predictions: Prediction[]) => {
  const result = await scrub(row.input, {
    config,
    semantic: async () => restore(row.input, predictions),
  });
  if (styles(row.input) !== styles(result.output)) throw Error("Changed styles: " + row.id);
  const outcome = desktopOutcome(row, result);
  if (outcome.violations || outcome.nested) throw Error("Invalid output " + row.id);
  return outcome;
};
const reader = async () => {
  const session = await ort.InferenceSession.create(
    "public/models/" + name + "/" + spec.files.weights,
  );
  let latest: ArrayLike<number> | undefined;
  const capture: OrtSession = {
    run: async (feeds) => {
      const output = await (session as unknown as OrtSession).run(feeds);
      latest = output.logits!.data;
      return output;
    },
  };
  const model = new Gliner(
    capture,
    (kind, values, dims) => new ort.Tensor(kind, values as bigint[], dims),
    tokenizer,
    spec,
  );
  // Cache only small inputs. Every key covers all six input tensors.
  const cache = new Map<string, ArrayLike<number>>();
  const read = async (input: string, coords: ReturnType<typeof coordinates>) => {
    const prior = cache.get(coords.tensors);
    if (prior) return prior;
    const raw = await model.extractEntities(input, labels, { threshold: 0.25 });
    if (!latest) throw Error("Missing logits");
    const reference = raw.flatMap((s) => classify(s.start, s.end, s.score, s.label));
    if (digest(reference) !== digest(coords.decode(latest, false))) throw Error("Decoder mismatch");
    if (cache.size < 900) cache.set(coords.tensors, latest);
    return latest;
  };
  return { read, release: () => session.release() };
};
const pair = async (
  row: Case,
  marker: string,
  infer: Awaited<ReturnType<typeof reader>>,
  counts: Counts,
) => {
  const front = {
    ...row,
    input: marker + row.input,
    gold: row.gold.map((m) => ({
      ...m,
      start: m.start + marker.length,
      end: m.end + marker.length,
    })),
  };
  const back = { ...row, input: row.input + marker };
  const a = coordinates(front.input),
    b = coordinates(back.input);
  if (a.tensors !== b.tensors || a.dropped !== 1 || b.dropped !== 1)
    throw Error("Unmatched inputs: " + row.id);
  const logits = await infer.read(front.input, a);
  const first = a.decode(logits, false);
  const last = b.decode(logits, false);
  const aligned = a.decode(logits, true);
  const shifted = aligned.map((p) => ({
    ...p,
    start: p.start - marker.length,
    end: p.end - marker.length,
  }));
  if (digest(shifted) !== digest(b.decode(logits, true))) throw Error("Unequal aligned outputs");
  counts.trailingDifferences += Number(digest(last) !== digest(shifted));
  const original = coordinates(row.input);
  const plain = await score(row, original.decode(await infer.read(row.input, original), false));
  const raw = await score(front, first);
  const trailing = await score(back, last);
  const fixed = await score(front, aligned);
  counts.pairs++;
  counts.newlyUnsafe += Number(fixed.unsafeDocuments > raw.unsafeDocuments);
  counts.resolvedUnsafe += Number(fixed.unsafeDocuments < raw.unsafeDocuments);
  counts.newAlarm += Number(fixed.falseAlarms > raw.falseAlarms);
  counts.clearedAlarm += Number(fixed.falseAlarms < raw.falseAlarms);
  counts.plainUnsafe += plain.unsafeDocuments;
  counts.frontUnsafe += raw.unsafeDocuments;
  counts.backUnsafe += trailing.unsafeDocuments;
  counts.alignedUnsafe += fixed.unsafeDocuments;
  counts.frontAlarm += raw.falseAlarms;
  counts.backAlarm += trailing.falseAlarms;
  counts.alignedAlarm += fixed.falseAlarms;
  counts.changedOffsets += Number(digest(first) !== digest(aligned));
};

const styledPass = async (directory: string, infer: Awaited<ReturnType<typeof reader>>) => {
  const suite = "shift-short";
  const rows = desktopCases(suite);
  const raw: DesktopOutcome[] = [],
    aligned: DesktopOutcome[] = [];
  mkdirSync(directory);
  for (const row of rows) {
    const coords = coordinates(row.input);
    const logits = await infer.read(row.input, coords);
    raw.push(await score(row, coords.decode(logits, false)));
    aligned.push(await score(row, coords.decode(logits, true)));
  }
  const save = (model: string, records: DesktopOutcome[]) =>
    writeFileSync(
      join(directory, model + ".json"),
      JSON.stringify({
        suite,
        model,
        corpus: digest(rows),
        records,
        outputs: digest(records.map((r) => r.output)),
      }),
      { flag: "wx" },
    );
  save("raw", raw);
  save("aligned", aligned);
};

await verifyWeights(name);
const infer = await reader();
const directory = process.argv[2];
if (directory) await styledPass(directory, infer);
const rows = desktopCases("shift-short").filter((r) => r.format === "plain");
const markers = ["\x1b", "\u200b", "\u200d", "▁"];
console.log(["codepoint", ...Object.keys(group())].join(","));
for (const marker of markers) {
  const counts = group();
  for (const row of rows) await pair(row, marker, infer, counts);
  console.log(
    ["U+" + marker.codePointAt(0)!.toString(16).padStart(4, "0"), ...Object.values(counts)].join(
      ",",
    ),
  );
}

await infer.release();
