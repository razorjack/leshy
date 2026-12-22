/// <reference types="node" />
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { resolveConfig } from "../../src/core/config.ts";
import { scrub } from "../../src/core/engine.ts";
import type { Span } from "../../src/core/types.ts";
import type { Gold } from "../benchmark/corpus.ts";
import { debugCorpus } from "../benchmark/v1/debug.ts";
import { backends } from "../benchmark/v1/models.ts";
import { verifyWeights } from "../climb/identity.ts";
import { digest } from "../climb/score.ts";
import { close, select, takeTrace, webVersion } from "./runtime.ts";

const [name, dir] = process.argv.slice(2);
const id = Object.keys(backends).find(
  (key): key is keyof typeof backends => key === name && key !== "privacy",
);
assert(id && dir);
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
hook.deregister();
const floor = Number(
  readFileSync("docs/evaluation/v1/runtime.csv", "utf8")
    .split("\n")
    .find((row) => row.startsWith(id + ","))
    ?.split(",")[1],
);
assert(Number.isFinite(floor));
await verifyWeights(id);
const all = debugCorpus();
assert.equal(digest(all), "c644caca7607c648ab6c56b1cd5ea0bd1a63b2ab4d7f9b971f7c40bbb4e03244");
const rows = all.filter((_, index) => index % 200 >= 20);
assert.equal(rows.length, 540);
const config = resolveConfig();
const observation = (length: number, gold: Gold[], spans: Gold[]) => {
  const mask = new Uint8Array(length);
  for (const s of spans) {
    assert(0 <= s.start && s.start < s.end && s.end <= length);
    mask.fill(1, s.start, s.end);
  }
  return {
    ranges: digest(spans.map((s) => [s.start, s.end, s.type])),
    targets: gold.map((m) => mask.slice(m.start, m.end).join("")),
  };
};

const measure = async (mode: "native1" | "wasm1", wanted?: Set<number>) => {
  select(mode);
  const infer = await load(id!, 1);
  const docs = [];
  const selected: Span[][] = [];
  try {
    for (const [i, row] of rows.entries()) {
      if (wanted && !wanted.has(i)) continue;
      const spans = (await infer(row.input)).filter((s) => s.score >= floor);
      if (wanted) selected.push(spans);
      const calls = takeTrace();
      const result = await scrub(row.input, { config, semantic: async () => spans });
      const ranges = result.replacements.map((s) => ({
        start: s.sourceStart,
        end: s.sourceEnd,
        type: s.type,
      }));
      docs.push({
        feeds: digest(calls.map((c) => [c.feeds, c.shape])),
        logits: digest(calls.map((c) => c.logits)),
        scores: digest(spans.map((s) => s.score)),
        adapter: observation(row.input.length, row.gold, spans),
        final: observation(row.input.length, row.gold, ranges),
        text: digest(result.output),
        alarm: !row.gold.length && row.input !== result.output,
      });
    }
  } finally {
    await close();
  }
  return { docs, selected };
};

type Measured = Awaited<ReturnType<typeof measure>>["docs"];
if (process.argv[4] === "changed") {
  const ref = JSON.parse(readFileSync(dir + "/" + id + ".json", "utf8")) as {
    native: Measured;
    wasm: Measured;
    corpus: string;
  };
  assert.equal(ref.corpus, digest(rows));
  const indices = ref.native.flatMap((d, i) => (d.text !== ref.wasm[i]!.text ? [i] : []));
  assert(indices.length);
  const selected = new Set(indices);
  const collect = async (mode: "native1" | "wasm1", previous: Measured) => {
    const capture = await measure(mode, selected);
    assert.deepEqual(
      capture.docs,
      indices.map((i) => previous[i]!),
    );
    return capture.selected;
  };
  const native = await collect("native1", ref.native);
  const wasm = await collect("wasm1", ref.wasm);
  writeFileSync(
    dir + "/" + id + "-changed.json",
    JSON.stringify({ indices, native, wasm, parent: digest(ref) }),
    { flag: "wx" },
  );
  console.log(id, indices.length);
} else {
  const { docs: native } = await measure("native1");
  const { docs: wasm } = await measure("wasm1");
  assert.deepEqual(
    native.map((d) => d.feeds),
    wasm.map((d) => d.feeds),
  );
  assert.equal(digest(wasm), digest((await measure("wasm1")).docs));
  assert.equal(digest(native), digest((await measure("native1")).docs));
  const payload = { id, floor, webVersion, corpus: digest(rows), native, wasm };
  writeFileSync(dir + "/" + id + ".json", JSON.stringify(payload), { flag: "wx" });
  console.log(id, digest(payload));
}
