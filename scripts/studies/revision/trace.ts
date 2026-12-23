import assert from "node:assert/strict";
import { install, trace } from "../transfer/boundary-hook.ts";
import { json } from "./tables.ts";
import type { Prediction } from "../../climb/evaluate.ts";

const [dir, out] = process.argv.slice(2);
assert(dir && out);
const check = install();
const { loadPaired, tokenizer } = await import("../coordinate-capture.ts");
const { SpanProcessor } = await import("../../../src/core/detect/semantic/gliner/processor.ts");
const { models } = await import("../../../src/core/detect/semantic/models.ts");
const { resolveConfig } = await import("../../../src/core/config.ts");
const { resolveBudget } = await import("../budget-replay.ts");
const { verifyEdits } = await import("../../edition2/application.ts");
const { scenarios, settings } = await import("./fixtures.ts");
const { capture } = await import("./capture.ts");
check();
const spec = models["gliner-x-small"]!;
const processor = new SpanProcessor(spec, tokenizer);
const cfg = resolveConfig();
const thresholds = cfg.detectors.flatMap((d) =>
  d.enabled && d.kind === "semantic"
    ? [
        {
          id: d.id,
          labels: d.labels,
          threshold: d.threshold ?? cfg.semantic.threshold,
          lone: d.loneThreshold ?? 0,
        },
      ]
    : [],
);
const inputs: number[][] = [];
const details: object[] = [];
const adapter = await loadPaired(
  (_, ids) => inputs.push(ids),
  (call) => {
    const { text, labels, threshold, logits, raw, aligned } = call;
    const batch = processor.prepareBatch([text], [...labels]);
    const ids = inputs.shift();
    assert.deepEqual(ids, batch.inputsIds[0]);
    const words = batch.batchTokens[0]!.map((word, i) => ({
      word,
      start: batch.batchWordsStartIdx[0]![i],
      end: batch.batchWordsEndIdx[0]![i],
      pieces: tokenizer.encode(word),
    }));
    const kept = words.filter((w) => w.pieces.length);
    const candidates = [];
    for (const [index, logit] of logits.entries()) {
      const probability = 1 / (1 + Math.exp(-logit));
      if (probability < 0.2) continue;
      const label = labels[index % labels.length]!;
      const cell = Math.floor(index / labels.length),
        left = Math.floor(cell / spec.maxWidth),
        right = left + (cell % spec.maxWidth);
      const bounds = (list: typeof words, decoded: typeof raw) => {
        if (!list[right]) return null;
        const start = list[left]!.start!,
          end = list[right]!.end!;
        const chosen = decoded.some(
          (d) =>
            d.start === start &&
            d.end === end &&
            d.label === label &&
            Math.abs(d.score - probability) < 1e-10,
        );
        return { start, end, chosen };
      };
      const original = bounds(words, raw),
        mapped = bounds(kept, aligned);
      if (original)
        candidates.push([
          index,
          label,
          left,
          right,
          logit,
          probability,
          original.start,
          original.end,
          original.chosen,
          mapped?.start,
          mapped?.end,
          mapped?.chosen,
        ]);
    }
    details.push({
      text,
      ids,
      wordMask: batch.wordsMasks[0],
      attention: batch.attentionMasks[0],
      words,
      labels,
      threshold,
      candidates,
      raw,
      aligned,
    });
  },
);
const pairs = capture(dir + "/old.json", "old");
const examples = [];
const describe = async (input: string, entries: Prediction[]) => {
  const {
    result: { result },
    state,
  } = await trace(input, () => resolveBudget({ input }, "original", entries));
  verifyEdits(input, result);
  return {
    entries,
    adjacent: state.adjacent,
    merged: state.merged,
    settled: state.settled,
    output: result.output,
    edits: result.replacements,
  };
};
try {
  for (const [i, { id, row }] of scenarios("old").entries()) {
    if (!["b21", "a31", "a01", "b25", "a11", "b20", "c16", "b10"].includes(id)) continue;
    const { cells, singles } = settings(row);
    const chosen = id === "b21" ? [0, 4, 1, 2, 3] : [0, 1, 2, 3];
    for (const j of chosen) {
      const input = [...cells, ...singles.flat()][j]!;
      const pair = await adapter.pair(input);
      assert.deepEqual(pair, pairs[i]![j]);
      assert.equal(details.length, 1);
      assert.equal((details[0] as { text: string }).text, input);
      examples.push({
        id,
        j,
        call: details.shift(),
        windows: pair.windows,
        original: await describe(input, pair.original),
        aligned: await describe(input, pair.aligned),
      });
    }
  }
} finally {
  await adapter.release();
}
json(
  out,
  "decode",
  {
    thresholds,
    maxWidth: spec.maxWidth,
    candidateFields:
      "index,label,left,right,logit,probability,rawStart,rawEnd,rawChosen,alignedStart,alignedEnd,alignedChosen",
    examples,
  },
  true,
);
