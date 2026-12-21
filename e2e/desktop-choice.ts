import { mkdtempDisposableSync, readdirSync, writeFileSync } from "node:fs";
import { cpus, tmpdir } from "node:os";
import { setTimeout as delay } from "node:timers/promises";
import { join, resolve } from "node:path";
import { _electron, type Page } from "@playwright/test";
import { styles } from "../src/core/detect/terminal.ts";
import { digest } from "../scripts/climb/score.ts";
import { desktopCases, desktopOutcome } from "../scripts/studies/desktop-choice.ts";
import type { WorkerRequest, WorkerResponse } from "../src/worker/protocol.ts";
import type { Prediction } from "../scripts/climb/evaluate.ts";
import type { ScrubResult } from "../src/core/types.ts";

const [study, model, suite, destination] = process.argv.slice(2);
if (!study || !/^[a-z0-9-]+$/.test(study) || !suite || !destination)
  throw Error("Expected study directory, model, suite and output path");
const variants = new Map([
  ["gliner", ""],
  ["nym", ""],
  ["gliner-trace", "?gliner&trace"],
  ["nym-trace", "?cache&trace"],
  ["nym-cache", "?cache"],
  ["nym-visible", "?visible"],
  ["nym-line", "?cache&line"],
  ["nym-context", "?cache&context"],
  ["nym-nearby", "?cache&context&nearby"],
  ["gliner-blank", "?gliner&blank"],
  ["gliner-control", "?gliner"],
  ["gliner-visible", "?gliner&visible"],
]);
if (!model || !variants.has(model)) throw Error("Unknown study model");
const capture = model.endsWith("-trace");
if (
  capture &&
  !["independent", "sealed", "context-pilot", "context-transfer", "painted", "owner"].includes(
    suite,
  )
)
  throw Error("Trace only the fixed synthetic panel");
const root = resolve(".benchmark", study, "desktop");
const files = readdirSync(join(root, "dist/assets")).filter((file) =>
  model === "gliner" ? /^detect\.worker-.*\.js$/.test(file) : file === "nym.worker.js",
);
if (files.length !== 1) throw Error("Expected exactly one worker");
const rows = desktopCases(suite);
type WindowCounts = { hits: number; misses: number };
type Response = WorkerResponse & { windows?: WindowCounts; trace?: Prediction[] };

const scan = async (page: Page) =>
  page.evaluate(
    async ({ file, inputs, reset }) => {
      const worker = new Worker("assets/" + file, { type: "module" });
      const request = (message: WorkerRequest) =>
        new Promise<Response>((resolve, reject) => {
          const timeout = setTimeout(() => reject(Error("Timeout at " + message.id)), 120000);
          worker.onerror = (error) => reject(Error(error.message));
          worker.onmessage = ({ data }: MessageEvent<Response>) => {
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
        const windows: WindowCounts[] = [];
        const trace: Prediction[][] = [];
        for (const [id, input] of inputs.entries()) {
          if (reset[id]) worker.postMessage({ kind: "forget", id: -2 } satisfies WorkerRequest);
          const before = performance.now();
          const response = await request({ kind: "scrub", id, input });
          durations.push(performance.now() - before);
          if (response.kind !== "result" || response.warning) throw Error("Fallback at " + id);
          if (response.windows) windows.push(response.windows);
          if (response.trace) trace.push(response.trace);
          results.push(response.result);
        }
        return {
          trace,
          windows,
          startMs: performance.timeOrigin + start,
          endMs: performance.timeOrigin + performance.now(),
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
    {
      file: files[0]! + variants.get(model)!,
      inputs: rows.map((row) => row.input),
      reset: rows.map(
        (row) => (suite === "edits" || suite === "line-edits") && row.format === "original",
      ),
    },
  );

// Sample before launching Electron so that warmup does not count towards
// the estimate of CPU activity from other work on the machine.
const ticks = () =>
  cpus().reduce(
    ({ idle, total }, { times }) => ({
      idle: idle + times.idle,
      total: total + times.user + times.nice + times.sys + times.idle + times.irq,
    }),
    { idle: 0, total: 0 },
  );
const baseline = async () => {
  const start = ticks();
  await delay(15000);
  const end = ticks();
  return (end.idle - start.idle) / (end.total - start.total);
};
const idle = process.env.LESHY_SAMPLE_BASELINE === "1" ? await baseline() : undefined;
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
    const power = () =>
      app.evaluate(({ powerMonitor }) => ({
        thermal: process.platform === "darwin" ? powerMonitor.getCurrentThermalState() : "unknown",
        battery: powerMonitor.isOnBatteryPower(),
      }));
    const before = await power();
    const { results, trace, ...timing } = await scan(page);
    const after = await power();
    const runtime = await app.evaluate(({ app }) => ({
      version: process.versions.electron,
      rendererPeakKiB: app
        .getAppMetrics()
        .filter((m) => m.type === "Tab")
        .map((m) => m.memory.peakWorkingSetSize),
    }));
    if (results.length !== rows.length) throw Error("Missing worker result");
    if (trace.length !== (capture ? rows.length : 0)) throw Error("Unexpected adapter trace");
    const records = rows.map((row, i) => {
      const result = results[i]!;
      const record = desktopOutcome(row, result);
      if (styles(row.input) !== styles(result.output)) record.violations++;
      return record;
    });
    const outputs = digest(records.map((record) => record.output));
    writeFileSync(
      destination,
      JSON.stringify({
        model,
        suite,
        corpus: digest(rows),
        runtime,
        idle,
        before,
        after,
        timing,
        outputs,
        trace: capture ? trace : undefined,
        traceDigest: capture ? digest(trace) : undefined,
        records,
      }),
      { flag: "wx" },
    );
    console.log(model, suite, records.length, outputs);
  } finally {
    await app.close();
  }
} finally {
  profile.remove();
}
