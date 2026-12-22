import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Span } from "../../../src/core/types.ts";
import type { Prediction } from "../../climb/evaluate.ts";
import { install, intervene, type Intervention } from "../repeat-intervention.ts";
import { panel, expand, mask, overlaps } from "./incidents.ts";

const [dir, out] = process.argv.slice(2);
assert(dir && out);
const check = install();
const { scrub } = await import("../../../src/core/engine.ts");
const { resolveConfig } = await import("../../../src/core/config.ts");
const { default: config } = await import("../../../leshy.config.ts");
const { restore } = await import("../../climb/evaluate.ts");
const { digest } = await import("../../climb/score.ts");
const { verifyEdits } = await import("../../edition2/application.ts");
const { save } = await import("../budget-replay.ts");
check();

const rows = panel().flatMap(expand);
const { data, hash, corpus } = JSON.parse(readFileSync(dir + "/gliner.json", "utf8")) as {
  data: Prediction[][];
  hash: string;
  corpus: string;
};
const batch = JSON.parse(readFileSync(dir + "/keep.json", "utf8")) as {
  corpus: string;
  requests: { index: number; label: string; baseline: string; kept: string }[];
};
assert.equal(digest(rows), corpus);
assert.equal(batch.corpus, corpus);
assert.equal(digest(data), hash);
const results = [];
for (const { index, label, baseline, kept } of batch.requests) {
  const { input, local, remote, id, relation, first } = rows[index]!;
  assert.equal(input.slice(local.start, local.end), label);
  const run = async (keep: string[], substitute?: Span[]) => {
    const observed: Span[] = [];
    const settings: Intervention = {
      input,
      control: local,
      removed: local,
      withhold: substitute !== undefined,
      restore: false,
      crossing: false,
      excluded: 0,
      observed,
    };
    if (substitute) settings.substitute = substitute;
    const result = await intervene(settings, () =>
      scrub(input, {
        config: resolveConfig(config, { keep }),
        semantic: async () => restore(input, data[index]!),
      }),
    );
    verifyEdits(input, result);
    const lines = result.output.split("\n");
    assert.equal(lines.length, 2);
    return {
      hash: digest(result),
      line: lines[first === "local" ? 1 : 0],
      remote: mask(input, remote, result),
      local: mask(input, local, result),
      selected: observed.filter((s) => overlaps(s, local)),
      crossing: settings.crossing,
    };
  };
  const off = await run([]),
    on = await run([label]);
  assert.equal(off.hash, baseline);
  assert.equal(on.hash, kept);
  const withheld = await run([], on.selected);
  const supplied = await run([label], off.selected);
  results.push({
    index,
    id,
    relation,
    first,
    crossing: +(off.crossing || on.crossing),
    off: off.selected.length,
    on: on.selected.length,
    before: off.remote,
    after: on.remote,
    withheld: withheld.remote,
    supplied: supplied.remote,
    localHidden: +(withheld.local === off.local),
    localKept: +(supplied.local === on.local),
    matchesKeptLine: +(withheld.line === on.line),
    matchesBaselineLine: +(supplied.line === off.line),
    withheldOutput: withheld.hash,
    suppliedOutput: supplied.hash,
  });
}
save(out, "exchange", results);
