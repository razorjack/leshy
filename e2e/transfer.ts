import assert from "node:assert/strict";
import { mkdtempDisposableSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { _electron } from "@playwright/test";
import { scan } from "./edition2-scan.ts";
import { programs, emissions } from "../scripts/studies/transfer/programs.ts";
import { raw } from "../scripts/studies/transfer/raw.ts";
import { panel, expand } from "../scripts/studies/transfer/incidents.ts";
import { open, readPanel, render } from "../scripts/edition2/panel/input.ts";
import { verifyEdits } from "../scripts/edition2/application.ts";
import { digest } from "../scripts/climb/score.ts";
import { revisionSuites } from "../scripts/studies/revision/worker-inputs.ts";

const [dir, mode] = process.argv.slice(2);
assert(dir);
assert(!mode || mode === "raw" || mode === "revision" || mode === "substitutions");
const files = readdirSync("dist/assets").filter((f) => /^detect\.worker-.*\.js$/.test(f));
assert.equal(files.length, 1);
const worker = "assets/" + files[0]!;
const version = JSON.parse(readFileSync("package.json", "utf8")).version;
const invoice = render(readPanel().incidents.find((i) => i.id === "b21")!, "positive", "target");
const inputs = Array.from({ length: 32 }, (_, index) => {
  let bit = 4;
  const input = invoice.input.replaceAll(open, () => (index & (1 << bit--) ? "\x1b[35;1m" : open));
  return { input };
});
const suites =
  mode === "revision" || mode === "substitutions"
    ? revisionSuites().filter((s) => mode === "revision" || s.name === mode)
    : mode
      ? [{ name: "raw", rows: raw().flat() }]
      : [
          { name: "invoice", rows: inputs },
          ...programs.map((name) => ({ name, rows: emissions(name).flat() })),
          { name: "gliner", rows: panel().flatMap(expand) },
        ];
const scratch = mkdtempDisposableSync(join(tmpdir(), "leshy-transfer-"));
try {
  const app = await _electron.launch({
    args: [resolve("."), "--user-data-dir=" + scratch.path, "--use-mock-keychain"],
    timeout: 60000,
  });
  try {
    const page = await app.firstWindow();
    await page.waitForURL("app://leshy/");
    const host = { page, worker, version, memory: async () => [] };
    for (const { name, rows } of suites) {
      const requests = rows.map(({ input }) => ({ input, forget: true }));
      const { results, environment } = await scan(host, requests);
      assert.equal(results.length, rows.length);
      for (const [i, result] of results.entries()) verifyEdits(rows[i]!.input, result);
      const inputs = digest(requests.map((r) => r.input)),
        outputs = digest(results);
      writeFileSync(
        join(dir, "worker-" + name + ".json"),
        JSON.stringify({ name, version, inputs, outputs, results, environment }),
        { flag: "wx" },
      );
      console.log(name, results.length, inputs, outputs);
    }
  } finally {
    await app.close();
  }
} finally {
  scratch.remove();
}
