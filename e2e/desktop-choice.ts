import { mkdtempDisposableSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { _electron, type Page } from "@playwright/test";
import { digest } from "../scripts/climb/score.ts";
import { desktopCases, desktopOutcome } from "../scripts/studies/desktop-choice.ts";
import type { WorkerRequest, WorkerResponse } from "../src/worker/protocol.ts";
import type { ScrubResult } from "../src/core/types.ts";

const [study, model, suite, destination] = process.argv.slice(2);
if (!study || !/^[a-z0-9-]+$/.test(study) || !suite || !destination)
  throw Error("Expected study directory, model, suite and output path");
if (model !== "nym" && model !== "gliner") throw Error("Choose gliner or nym");
const root = resolve(".benchmark", study, "desktop");
const files = readdirSync(join(root, "dist/assets")).filter((file) =>
  model === "nym" ? file === "nym.worker.js" : /^detect\.worker-.*\.js$/.test(file),
);
if (files.length !== 1) throw Error("Expected exactly one worker");
const rows = desktopCases(suite);

const scan = async (page: Page) =>
  page.evaluate(
    async ({ file, inputs }) => {
      const worker = new Worker("assets/" + file, { type: "module" });
      const request = (message: WorkerRequest) =>
        new Promise<WorkerResponse>((resolve, reject) => {
          const timeout = setTimeout(() => reject(Error("Timeout at " + message.id)), 120000);
          worker.onerror = (error) => reject(Error(error.message));
          worker.onmessage = ({ data }: MessageEvent<WorkerResponse>) => {
            if (data.id !== message.id || data.kind === "progress") return;
            clearTimeout(timeout);
            if (data.kind === "error") reject(Error(data.message + " at " + message.id));
            else resolve(data);
          };
          worker.postMessage(message);
        });
      try {
        const start = performance.now();
        const ready = await request({ kind: "warmup", id: -1 });
        if (ready.kind !== "ready") throw Error("Warmup failed");
        const startup = performance.now() - start;
        const results: ScrubResult[] = [];
        const durations: number[] = [];
        for (const [id, input] of inputs.entries()) {
          const before = performance.now();
          const response = await request({ kind: "scrub", id, input });
          durations.push(performance.now() - before);
          if (response.kind !== "result" || response.warning) throw Error("Fallback at " + id);
          results.push(response.result);
        }
        return {
          startup,
          durations,
          results,
          isolated: crossOriginIsolated,
          cores: navigator.hardwareConcurrency,
        };
      } finally {
        worker.terminate();
      }
    },
    { file: files[0]!, inputs: rows.map((row) => row.input) },
  );

const profile = mkdtempDisposableSync(join(tmpdir(), "leshy-choice-"));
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
    const { results, ...timing } = await scan(page);
    const runtime = await app.evaluate(({ app }) => ({
      version: process.versions.electron,
      rendererPeakKiB: app
        .getAppMetrics()
        .filter((m) => m.type === "Tab")
        .map((m) => m.memory.peakWorkingSetSize),
    }));
    if (results.length !== rows.length) throw Error("Missing worker result");
    const records = rows.map((row, i) => desktopOutcome(row, results[i]!));
    const outputs = digest(records.map((record) => record.output));
    writeFileSync(
      destination,
      JSON.stringify({ model, suite, corpus: digest(rows), runtime, timing, outputs, records }),
      { flag: "wx" },
    );
    console.log(model, suite, records.length, outputs);
  } finally {
    await app.close();
  }
} finally {
  profile.remove();
}
