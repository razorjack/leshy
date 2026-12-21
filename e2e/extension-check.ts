import assert from "node:assert/strict";
import { mkdtempDisposableSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { _electron, type Page } from "@playwright/test";
import { separatorCases } from "../scripts/studies/separator-cases.ts";
import { panelRows } from "../scripts/studies/extension-replay.ts";
import { digest } from "../scripts/climb/score.ts";
import type { ScrubOverrides, WorkerRequest, WorkerResponse } from "../src/worker/protocol.ts";
import type { ScrubResult } from "../src/core/types.ts";

const [study, out, ...suites] = process.argv.slice(2);
assert(study && /^[a-z0-9-]+$/.test(study) && out && suites.length);
const dir = resolve(".benchmark", study);
const root = join(dir, "desktop");
const files = readdirSync(join(root, "dist/assets")).filter((f) =>
  /^detect\.worker-.*\.js$/.test(f),
);
assert.equal(files.length, 1);
type Check = {
  i: number;
  original: string;
  candidate: string;
  changed: boolean;
  overrides?: ScrubOverrides;
};
type RecordCheck = Check & { suite: string; input: string; format: string; undo: boolean };
const sequence: RecordCheck[] = [];
for (const suite of suites) {
  const rows = suite.startsWith("separator-") ? separatorCases(suite.slice(10)) : panelRows(suite);
  const check = JSON.parse(readFileSync(join(dir, suite + ".check.json"), "utf8")) as {
    corpus: string;
    suite: string;
    subset: Check[];
  };
  assert.equal(suite, check.suite);
  assert.equal(check.corpus, digest(rows));
  for (const item of check.subset) {
    const row = rows[item.i]!;
    const previous = sequence.at(-1);
    sequence.push({ ...item, input: row.input, format: row.format, suite, undo: false });
    if (!item.overrides && row.format === "edit") {
      assert(previous?.format === "block" && previous.i === item.i - 1);
      sequence.push({ ...previous, undo: true });
    }
  }
}
const scan = (page: Page, file: string) =>
  page.evaluate(
    async ({ file, inputs }) => {
      const worker = new Worker("assets/" + file, { type: "module" });
      const ask = (request: WorkerRequest) =>
        new Promise<WorkerResponse>((resolve, reject) => {
          const timer = setTimeout(() => reject(Error("Timed out at " + request.id)), 120000);
          worker.onerror = (event) => reject(Error(event.message));
          worker.onmessage = ({ data }: MessageEvent<WorkerResponse>) => {
            if (data.id !== request.id || data.kind === "progress") return;
            clearTimeout(timer);
            if (data.kind === "error") reject(Error(data.message));
            else resolve(data);
          };
          worker.postMessage(request);
        });
      try {
        const start = performance.now();
        const ready = await ask({ id: -1, kind: "warmup" });
        if (ready.kind !== "ready") throw Error("Warmup failed");
        const startup = performance.now() - start;
        const results: ScrubResult[] = [];
        const durations: number[] = [];
        for (const [id, { input, overrides }] of inputs.entries()) {
          const begin = performance.now();
          const response = await ask({ kind: "scrub", id, input, overrides });
          durations.push(performance.now() - begin);
          if (response.kind !== "result" || response.warning)
            throw Error("Worker fallback at " + id);
          results.push(response.result);
        }
        return {
          results,
          startup,
          durations,
          isolated: crossOriginIsolated,
          cores: navigator.hardwareConcurrency,
        };
      } finally {
        worker.terminate();
      }
    },
    { file, inputs: sequence.map(({ input, overrides }) => ({ input, overrides })) },
  );

const profile = mkdtempDisposableSync(join(tmpdir(), "leshy-extension-"));
try {
  const app = await _electron.launch({
    args: [
      root,
      "--user-data-dir=" + profile.path,
      "--use-mock-keychain",
      "--allow-pre-commit-input",
    ],
    timeout: 60000,
  });
  try {
    const page = await app.firstWindow({ timeout: 30000 });
    await page.waitForURL("app://leshy/");
    const version = await app.evaluate(() => process.versions.electron);
    const passes = [];
    for (const mode of ["original", "candidate"] as const) {
      const { results, ...conditions } = await scan(
        page,
        mode === "original" ? files[0]! : "extension.worker.js",
      );
      assert.equal(results.length, sequence.length);
      const mismatches = sequence.flatMap((r, i) => (digest(results[i]) === r[mode] ? [] : [i]));
      const summary = suites.map((suite) => {
        const rows = sequence.filter((r) => r.suite === suite);
        const wrong = mismatches.filter((i) => sequence[i]!.suite === suite);
        const result = {
          suite,
          unique: new Set(rows.map((r) => r.i)).size,
          changed: rows.filter((r) => !r.undo && !r.overrides && r.changed).length,
          undo: rows.filter((r) => r.undo).length,
          mismatches: wrong.length,
        };
        const corrections = rows.filter((r) => r.overrides).length;
        if (suite.startsWith("separator-")) return { ...result, corrections };
        return result;
      });
      console.log(mode, summary);
      passes.push({
        mode,
        summary,
        conditions,
        mismatches,
        outputs: digest(results.map((r) => digest(r))),
      });
    }
    writeFileSync(out, JSON.stringify({ version, passes }), { flag: "wx" });
  } finally {
    await app.close();
  }
} finally {
  profile.remove();
}
