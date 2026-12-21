import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { Tokenizer } from "@huggingface/tokenizers";
import userConfig from "../../leshy.config.ts";
import { resolveConfig } from "../../src/core/config.ts";
import { detectSemantic, WindowCache } from "../../src/core/detect/semantic/detect.ts";
import type { Gliner } from "../../src/core/detect/semantic/gliner/runtime.ts";
import { directory } from "../benchmark/v1/models.ts";
import { verifyWeights } from "../climb/identity.ts";
import { nymInference } from "../climb/nym.ts";
import { windowCache } from "../studies/nym-cache.ts";
import { editCases, revisions } from "../studies/worker-edits.ts";

// Replay the worker cache keys without measuring time or running either model.
await verifyWeights("nym-small");
const asset = (name: string) =>
  JSON.parse(readFileSync(directory("nym-small") + "/" + name + ".json", "utf8"));
const tokenizer = new Tokenizer(asset("tokenizer"), asset("tokenizer_config"));
const labels = Object.values<string>(asset("config").id2label);
const config = resolveConfig(userConfig);
const cases = editCases();
const targets = ["ERROR", "TRACE", "A BUG", "A DBG"];
const controls = cases
  .filter((c) => c.format === "word")
  .flatMap(({ input }) => {
    assert(input.startsWith("DEBUG"));
    return targets.flatMap((format) => [
      { input, format: "original" },
      { input: format + input.slice(5), format },
    ]);
  });
for (const [stage, prefix] of Object.entries({
  ...revisions,
  ...Object.fromEntries(targets.map((t) => [t, t.padEnd(24)])),
})) {
  const tokens = tokenizer.encode(prefix + "\npoll").tokens;
  console.log(stage, tokens.slice(1, tokens.indexOf("\n")));
}
const rows = ["cache,stage,n,glinerMisses,nymMisses"];
for (const mode of ["normal", "reset", "control"]) {
  const cache = new WindowCache();
  const nym = windowCache(async (ids) => new Float32Array(ids.length * labels.length));
  const counts = new Map<string, number>();
  for (const { input, format } of mode === "control" ? controls : cases) {
    if (mode === "reset" || format === "original") {
      cache.clear();
      nym.forget();
    }
    let misses = 0;
    const gliner: Pick<Gliner, "extractEntities"> = {
      extractEntities: async () => {
        misses++;
        return [];
      },
    };
    await detectSemantic(input, config.detectors, gliner as Gliner, config.semantic.threshold, {
      cache,
    });
    const request = nym.begin();
    await nymInference(tokenizer, labels, request.run)(input);
    const nymMisses = request.finish().misses;
    if (mode === "control" && format === "original") continue;
    const key = [format, misses, nymMisses].join(",");
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  for (const name of mode === "control" ? targets : Object.keys(revisions)) {
    let total = 0;
    for (const [key, n] of counts) {
      const [stage, glinerMisses, nymMisses] = key.split(",");
      if (stage !== name) continue;
      total += n;
      rows.push([mode, stage, n, glinerMisses, nymMisses].join(","));
    }
    assert.equal(total, 96);
  }
}
const file = "docs/evaluation/v2/edit-windows.csv";
const csv = rows.join("\n") + "\n";
if (process.argv.includes("--write")) writeFileSync(file, csv);
else assert.equal(readFileSync(file, "utf8"), csv);
