import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { digest } from "../scripts/climb/score.ts";
import { verifyEdits } from "../scripts/edition2/application.ts";
import { families, panel, requests, salts } from "../scripts/studies/linkage/panel.ts";
import { transferBatch } from "../scripts/studies/linkage/transfer.ts";
import { json } from "../scripts/studies/revision/tables.ts";
import { outsiderBatch } from "../scripts/studies/linkage/outsiders.ts";
import { withHost } from "./edition2-host.ts";
import { replayWorkers } from "./linkage-replay.ts";
import { scan } from "./edition2-scan.ts";
import { grouped } from "./linkage-batches.ts";

const [dir, mode] = process.argv.slice(2);
assert(dir && (!mode || mode === "outsiders" || mode === "replay"));
const version = JSON.parse(readFileSync("package.json", "utf8")).version;
await withHost("demo", false, async (host) => {
  if (mode === "replay") return replayWorkers(host, "demo", dir);
  for (const family of mode ? [mode] : families) {
    for (const salt of salts) {
      const name = family + "-" + salt;
      const path = join(dir, name + ".json");
      const batch = mode ? outsiderBatch(salt) : requests(panel(family), salt);
      const inputs = digest(batch);
      if (existsSync(path)) {
        const prior = JSON.parse(readFileSync(path, "utf8"));
        assert.equal(prior.inputs, inputs);
        assert.equal(prior.outputs, digest(prior.results));
        assert.equal(prior.browser, host.version);
        continue;
      }
      const { results, environment } = await scan(host, batch);
      assert.equal(results.length, batch.length);
      for (const [i, result] of results.entries()) verifyEdits(batch[i]!.input, result);
      json(
        dir,
        name,
        { version, browser: host.version, inputs, outputs: digest(results), environment, results },
        true,
      );
      console.log(name, batch.length);
    }
  }
  if (mode) return;
  const groups = salts.map((salt) => ({
    name: "transfer-" + salt,
    rows: transferBatch(salt),
    results: [],
  }));
  await grouped({ ...host, version }, dir, "transfer", groups);
});
