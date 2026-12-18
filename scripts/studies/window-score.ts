import { resolveConfig } from "../../src/core/config.ts";
import { scrub } from "../../src/core/engine.ts";
import { WindowCache, detectSemantic } from "../../src/core/detect/semantic/detect.ts";
import { loadGlinerNode } from "../spike/gliner-node.ts";
import { verifyWeights } from "../climb/identity.ts";
import type { Case } from "../climb/data.ts";
import { score, report, digest } from "../climb/score.ts";
import { windowEdits } from "./window-edits.ts";

const rounds = Number(process.argv[2] ?? 16);
if (!Number.isInteger(rounds) || rounds < 1 || rounds > 16)
  throw new Error("Choose 1 to 16 rounds");
const config = resolveConfig();
if (config.semantic.model !== "gliner-x-small") throw new Error("Expected GLiNER X-Small");
await verifyWeights(config.semantic.model);
const model = await loadGlinerNode(config.semantic.model);

class TrackedCache extends WindowCache {
  hits = 0;
  override get(key: string) {
    const value = super.get(key);
    if (value) this.hits++;
    return value;
  }
}

const evaluate = async (row: Case, cache?: TrackedCache) => {
  const spans = await detectSemantic(
    row.input,
    config.detectors,
    model,
    config.semantic.threshold,
    { cache },
  );
  const result = await scrub(row.input, { config, semantic: async () => spans });
  const summary = report();
  score(summary, row, result);
  const { counts } = summary;
  if (counts.violations) throw new Error("Integrity failure: " + row.id);
  return { counts, hash: digest([row, spans, result]) };
};

const counters = () => ({
  pairs: 0,
  cacheHits: 0,
  mismatches: 0,
  wholeBefore: 0,
  wholeAfter: 0,
  lost: 0,
  recovered: 0,
  unsafeBefore: 0,
  unsafeAfter: 0,
  newUnsafe: 0,
  nowSafe: 0,
  cleanBefore: 0,
  cleanAfter: 0,
});
type Counts = ReturnType<typeof counters>;
type Run = Awaited<ReturnType<typeof evaluate>>;
const totals = new Map<string, Counts>();
const hashes: string[] = [];
const compare = async (row: Case, cache: TrackedCache, before: Run) => {
  const hits = cache.hits;
  const after = await evaluate(row, cache);
  const fresh = await evaluate(row);
  hashes.push(digest([before.hash, after.hash, fresh.hash]));
  const a = before.counts;
  const b = after.counts;
  return {
    pairs: 1,
    cacheHits: cache.hits - hits,
    mismatches: Number(after.hash !== fresh.hash),
    wholeBefore: a.whole,
    wholeAfter: b.whole,
    lost: Number(b.whole > a.whole),
    recovered: Number(a.whole > b.whole),
    unsafeBefore: a.unsafeDocuments,
    unsafeAfter: b.unsafeDocuments,
    newUnsafe: Number(b.unsafeDocuments > a.unsafeDocuments),
    nowSafe: Number(a.unsafeDocuments > b.unsafeDocuments),
    cleanBefore: a.falseAlarms,
    cleanAfter: b.falseAlarms,
  };
};
const add = (key: string, delta: Counts) => {
  const current = totals.get(key) ?? counters();
  for (const name of Object.keys(current) as (keyof Counts)[]) current[name] += delta[name];
  totals.set(key, current);
};

let number = 0;
for (const { position, base, recase, insert } of windowEdits(rounds)) {
  const cache = new TrackedCache();
  const before = await evaluate(base, cache);
  for (const [edit, row] of [
    ["recase", recase],
    ["insert", insert],
  ] as const) {
    const delta = await compare(row, cache, before);
    for (const group of ["all", base.format, position, base.format + "/" + position])
      add(edit + "/" + group, delta);
  }
  if (++number % 120 === 0) console.error(number, "triples");
}
console.log(
  JSON.stringify({ rounds, hash: digest(hashes), results: Object.fromEntries(totals) }, null, 2),
);
