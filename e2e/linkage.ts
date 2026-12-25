import assert from "node:assert/strict";
import { existsSync, mkdtempDisposableSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { _electron } from "@playwright/test";
import { digest } from "../scripts/climb/score.ts";
import { verifyEdits } from "../scripts/edition2/application.ts";
import { panel, requests, salts } from "../scripts/studies/linkage/panel.ts";
import { json } from "../scripts/studies/revision/tables.ts";
import { pasteBatch } from "../scripts/studies/linkage/paste.ts";
import { collisionBatch } from "../scripts/studies/linkage/collision.ts";
import { grouped } from "./linkage-batches.ts";
import { appearanceBatch } from "../scripts/studies/linkage/appearance.ts";
import { transferBatch } from "../scripts/studies/linkage/transfer.ts";
import { cascadeBatch } from "../scripts/studies/linkage/cascade.ts";
import { jointBatch } from "../scripts/studies/linkage/joint.ts";
import { orderBatch } from "../scripts/studies/linkage/order.ts";
import { rosterBatch } from "../scripts/studies/linkage/roster.ts";
import { outsiderBatch } from "../scripts/studies/linkage/outsiders.ts";
import { replayWorkers } from "./linkage-replay.ts";
import { scan } from "./edition2-scan.ts";

const buildBatch = async (dir: string, family: string, salt: string) => {
  if (family === "outsiders") return outsiderBatch(salt);
  if (family === "transfer") return transferBatch(salt);
  if (family === "ties" || family === "cascade") return cascadeBatch(dir, family, salt);
  if (family === "joint") return jointBatch(salt);
  if (family === "order") return orderBatch(dir, salt);
  if (family === "roster") return rosterBatch(salt);
  if (family === "appearance") return appearanceBatch(salt);
  if (family === "collision") return collisionBatch(dir, salt);
  if (family.startsWith("paste-")) return pasteBatch(family.slice(6), salt);
  return requests(panel(family), salt);
};
const [dir, ...families] = process.argv.slice(2);
assert(dir && families.length);
const files = readdirSync("dist/assets").filter((f) => /^detect\.worker-.*\.js$/.test(f));
assert.equal(files.length, 1);
const worker = "assets/" + files[0]!;
const version = JSON.parse(readFileSync("package.json", "utf8")).version;
const scratch = mkdtempDisposableSync(join(tmpdir(), "leshy-linkage-"));
try {
  const app = await _electron.launch({
    args: [resolve("."), "--user-data-dir=" + scratch.path, "--use-mock-keychain"],
    timeout: 60000,
  });
  try {
    const page = await app.firstWindow();
    await page.waitForURL("app://leshy/");
    const host = { page, worker, version, memory: async () => [] };
    for (const family of families) {
      if (family === "replay") {
        await replayWorkers(host, "desktop", dir);
        continue;
      }
      if (
        family.startsWith("paste-") ||
        [
          "collision",
          "appearance",
          "roster",
          "order",
          "joint",
          "ties",
          "cascade",
          "transfer",
        ].includes(family)
      ) {
        const groups = [];
        for (const salt of salts) {
          const rows = await buildBatch(dir, family, salt);
          groups.push({ name: family + "-" + salt, rows, results: [] });
        }
        await grouped(host, dir, family, groups);
        continue;
      }
      for (const salt of salts) {
        const name = family + "-" + salt;
        if (existsSync(join(dir, name + ".json"))) continue;
        const batch = await buildBatch(dir, family, salt);
        const { results, environment } = await scan(host, batch);
        assert.equal(results.length, batch.length);
        for (const [i, result] of results.entries()) verifyEdits(batch[i]!.input, result);
        const inputs = digest(batch),
          outputs = digest(results);
        json(dir, name, { version, inputs, outputs, environment, results }, true);
        console.log(name, batch.length, outputs);
      }
    }
  } finally {
    await app.close();
  }
} finally {
  scratch.remove();
}
