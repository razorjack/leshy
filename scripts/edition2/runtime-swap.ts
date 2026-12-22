/// <reference types="node" />
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolveConfig } from "../../src/core/config.ts";
import { scrub } from "../../src/core/engine.ts";
import type { Span } from "../../src/core/types.ts";
import type { Gold, Example } from "../benchmark/corpus.ts";
import { debugCorpus } from "../benchmark/v1/debug.ts";
import { digest } from "../climb/score.ts";

interface Summary {
  text: string;
  final: { targets: string[] };
  adapter: { targets: string[] };
}
interface Capture {
  parent: string;
  indices: number[];
  native: Span[][];
  wasm: Span[][];
}
const [directory] = process.argv.slice(2);
assert(directory);
const rows = debugCorpus().filter((_, i) => i % 200 >= 20);
const config = resolveConfig();
const evaluate = async (row: Example, spans: Span[]) => {
  const result = await scrub(row.input, { config, semantic: async () => structuredClone(spans) });
  const mask = new Uint8Array(row.input.length);
  for (const s of result.replacements) mask.fill(1, s.sourceStart, s.sourceEnd);
  return {
    text: digest(result.output),
    targets: row.gold.map((m) => mask.slice(m.start, m.end).join("")),
  };
};

const key = (s: Span) => [s.start, s.end, s.type, s.detector].join("/");
const sameRanges = (a: Span[], b: Span[]) => a.map(key).join(",") === b.map(key).join(",");
const scoresFrom = (a: Span[], b: Span[]) => {
  const scores = new Map(b.map((s) => [key(s), s.score]));
  assert.equal(scores.size, b.length);
  return a.map((s) => ({ ...s, score: scores.get(key(s)) ?? s.score }));
};

const overlaps = (s: Span, m: Gold) => s.start < m.end && s.end > m.start;
const classify = (actual: string, native: string, wasm: string) => {
  assert.notEqual(native, wasm);
  if (actual === native) return "N";
  if (actual === wasm) return "W";
  return "other";
};

const hybrid = async (row: Example, j: number, local: Span[], remote: Span[]) => {
  const mark = row.gold[j]!;
  const hits = local.filter((s) => overlaps(s, mark));
  const others = remote.filter((s) => !overlaps(s, mark));
  const mix = [...hits, ...others].sort((a, b) => a.start - b.start || a.end - b.end);
  const outcome = await evaluate(row, mix);
  return outcome.targets[j]!;
};

const document = async (row: Example, native: Span[], wasm: Span[]) => {
  const a = await evaluate(row, native);
  const b = await evaluate(row, wasm);
  const nw = await evaluate(row, scoresFrom(native, wasm));
  const wn = await evaluate(row, scoresFrom(wasm, native));
  return { a, b, nw, wn };
};
const inspect = async (id: string) => {
  const read = (suffix: string) =>
    JSON.parse(readFileSync(directory + "/" + id + suffix + ".json", "utf8"));
  const ref = read("") as { corpus: string; native: Summary[]; wasm: Summary[] };
  const source = read("-changed") as Capture;
  assert.equal(digest(ref), source.parent);
  assert.equal(digest(rows), ref.corpus);
  const labels = [];
  const outputs = [];
  for (const [k, i] of source.indices.entries()) {
    const row = rows[i]!,
      native = source.native[k]!,
      wasm = source.wasm[k]!;
    const { a, b, nw, wn } = await document(row, native, wasm);
    const left = ref.native[i]!,
      right = ref.wasm[i]!;
    assert.equal(a.text, left.text);
    assert.equal(b.text, right.text);
    assert.deepEqual(a.targets, left.final.targets);
    assert.deepEqual(b.targets, right.final.targets);
    const swap = (value: string) => classify(value, a.text, b.text);
    outputs.push({
      id,
      i,
      same: Number(sameRanges(native, wasm)),
      nw: swap(nw.text),
      wn: swap(wn.text),
    });
    for (const [j, m] of row.gold.entries()) {
      if (a.targets[j] === b.targets[j] || left.adapter.targets[j] !== right.adapter.targets[j])
        continue;
      const before = native.filter((s) => overlaps(s, m)),
        after = wasm.filter((s) => overlaps(s, m));
      const dec = (value: string) => classify(value, a.targets[j]!, b.targets[j]!);
      const n = await hybrid(row, j, native, native),
        w = await hybrid(row, j, wasm, wasm);
      assert.equal(n, a.targets[j]);
      assert.equal(w, b.targets[j]);
      labels.push({
        id,
        i,
        j,
        role: m.type,
        native: before.length,
        wasm: after.length,
        same: Number(sameRanges(before, after)),
        scoreNW: dec(nw.targets[j]!),
        scoreWN: dec(wn.targets[j]!),
        localNW: dec(await hybrid(row, j, native, wasm)),
        localWN: dec(await hybrid(row, j, wasm, native)),
      });
    }
  }
  return { labels, outputs };
};

const reports = [];
for (const id of ["gliner-x-small", "gliner-multi-pii", "multilang", "baltic"])
  reports.push(await inspect(id));
const csv = (records: object[]) =>
  [Object.keys(records[0]!).join(","), ...records.map((r) => Object.values(r).join(","))].join(
    "\n",
  );
const mode = process.argv[3];
assert(mode === "labels" || mode === "outputs");
console.log(csv(reports.flatMap<object>((r) => r[mode])));
