/// <reference types="node" />
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Span } from "../../src/core/types.ts";
import { install, intervene } from "../studies/repeat-intervention.ts";
import { debugCorpus } from "../benchmark/v1/debug.ts";
import { digest } from "../climb/score.ts";

const [dir, mode] = process.argv.slice(2);
assert(dir && (mode === "repeat" || mode === "threshold"));
const verify = install();
const { scrub } = await import("../../src/core/engine.ts");
const { resolveConfig } = await import("../../src/core/config.ts");
verify();
const config = resolveConfig();
const rows = debugCorpus().filter((_, i) => i % 200 >= 20);
const capture = (id: string, i: number) => {
  const file = (suffix: string) =>
    JSON.parse(readFileSync(dir + "/" + id + suffix + ".json", "utf8"));
  const source = file("-changed") as {
    indices: number[];
    native: Span[][];
    wasm: Span[][];
    parent: string;
  };
  const ref = file("");
  assert.equal(source.parent, digest(ref));
  assert.equal(ref.corpus, digest(rows));
  const k = source.indices.indexOf(i);
  assert(k >= 0);
  const input = rows[i]!.input;
  const run = async (spans: Span[]) =>
    scrub(input, { config, semantic: async () => structuredClone(spans) });
  return { native: source.native[k]!, wasm: source.wasm[k]!, run, input, ref };
};

const repeat = async (id: string, i: number, j: number) => {
  const { native, wasm, run, input, ref } = capture(id, i);
  const row = rows[i]!;
  const mark = row.gold[j]!;
  const removed = row.gold[1 - j]!;
  assert.equal(
    input.slice(mark.start, mark.end).toLowerCase(),
    input.slice(removed.start, removed.end).toLowerCase(),
  );
  const result: Record<string, string | number> = { id, i, j };
  for (const [side, spans] of [
    ["native", native],
    ["wasm", wasm],
  ] as const) {
    const mask = (r: Awaited<ReturnType<typeof run>>) => {
      const bits = new Uint8Array(input.length);
      for (const s of r.replacements) bits.fill(1, s.sourceStart, s.sourceEnd);
      return bits.slice(mark.start, mark.end).join("");
    };
    const before = await run(spans);
    assert.equal(mask(before), ref[side][i].final.targets[j]);
    const settings = {
      input,
      removed,
      control: { start: 0, end: input.length },
      withhold: true,
      restore: false,
      excluded: 0,
      crossing: false,
    };
    const blocked = await intervene(settings, () => run(spans));
    assert.deepEqual(await run(spans), before);
    result[side] = mask(before);
    result[side + "Removed"] = settings.excluded;
    result[side + "Blocked"] = mask(blocked);
  }
  return result;
};

const threshold = async (i: number) => {
  const id = "gliner-multi-pii";
  const { native, wasm, run, input, ref } = capture(id, i);
  assert.equal(rows[i]!.gold.length, 0);
  const first = native[0]!,
    second = wasm[0]!;
  assert.deepEqual(
    [first.start, first.end, first.detector],
    [second.start, second.end, second.detector],
  );
  const detector = config.detectors.find((d) => d.id === first.detector);
  assert(detector?.kind === "semantic" && detector.loneThreshold !== undefined);
  const floor = detector.loneThreshold;
  const alarm = async (spans: Span[], score: number) => {
    const result = await run([{ ...spans[0]!, score }, ...spans.slice(1)]);
    return { alarm: Number(result.output !== input), text: digest(result.output) };
  };
  for (const [side, spans, other] of [
    ["native", native, wasm],
    ["wasm", wasm, native],
  ] as const) {
    const otherSide = side === "wasm" ? "native" : "wasm";
    assert.equal((await alarm(spans, spans[0]!.score)).text, ref[side][i].text);
    assert.equal((await alarm(spans, other[0]!.score)).text, ref[otherSide][i].text);
    assert.equal((await alarm(spans, floor - Number.EPSILON)).alarm, 0);
    assert.equal((await alarm(spans, floor)).alarm, 1);
  }
  return {
    id,
    i,
    detector: first.detector,
    native: first.score,
    wasm: second.score,
    floor,
    below: 0,
    at: 1,
  };
};

const records = [];
if (mode === "repeat") {
  for (const [id, i, j] of [
    ["gliner-multi-pii", 105, 1],
    ["gliner-multi-pii", 165, 0],
    ["gliner-multi-pii", 165, 1],
    ["multilang", 145, 1],
    ["multilang", 385, 1],
    ["multilang", 451, 0],
  ] as const)
    records.push(await repeat(id, i, j));
} else {
  for (const i of [57, 317, 417, 537]) records.push(await threshold(i));
}
console.log(Object.keys(records[0]!).join(","));
for (const record of records) console.log(Object.values(record).join(","));
