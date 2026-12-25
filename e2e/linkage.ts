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
import { scan } from "./edition2-scan.ts";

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
    for (const salt of salts)
      for (const family of families) {
        const name = family + "-" + salt;
        const paste = family.startsWith("paste-");
        if (existsSync(join(dir, name + ".json"))) continue;
        const batch = paste ? pasteBatch(family.slice(6), salt) : requests(panel(family), salt);
        const { results, environment } = await scan(host, batch);
        assert.equal(results.length, batch.length);
        for (const [i, result] of results.entries()) verifyEdits(batch[i]!.input, result);
        const inputs = digest(batch),
          outputs = digest(results);
        json(dir, name, { version, inputs, outputs, environment, results }, true);
        console.log(name, batch.length, outputs);
      }
  } finally {
    await app.close();
  }
} finally {
  scratch.remove();
}
