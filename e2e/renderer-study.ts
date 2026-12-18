import { mkdtempDisposableSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { _electron, chromium, type Page } from "@playwright/test";
import { resolveConfig } from "../src/core/config.ts";
import { scrub } from "../src/core/engine.ts";
import type { ScrubResult } from "../src/core/types.ts";
import type { WorkerResponse } from "../src/worker/protocol.ts";
import { validation } from "../scripts/race/corpus.ts";
import { debugCorpus } from "../scripts/benchmark/v1/debug.ts";
import { record, report as benchmark } from "../scripts/benchmark/score.ts";
import { digest, report, score } from "../scripts/climb/score.ts";
import { predict, restore } from "../scripts/climb/evaluate.ts";
import { loadShipping } from "../scripts/studies/shipping.ts";

const options = process.argv.slice(3);
if (options.some((arg) => arg !== "--forget" && arg !== "--validation"))
  throw new Error("Expected --forget or --validation");
const clearCache = options.includes("--forget");
const fresh = options.includes("--validation") ? undefined : debugCorpus();
const rows = fresh ?? validation();
const corpus = digest(rows);
const expected = fresh
  ? "c644caca7607c648ab6c56b1cd5ea0bd1a63b2ab4d7f9b971f7c40bbb4e03244"
  : "2866289bad6a2beaefa23b4e8ffb9a924e44dd1ce340a5914a8d34ea251a2558";
if (corpus !== expected) throw new Error("Corpus changed");

const scan = async (page: Page, directory: string) => {
  const files = readdirSync(directory + "/assets").filter((file) =>
    /^detect\.worker-.*\.js$/.test(file),
  );
  if (files.length !== 1) throw new Error("Expected one production worker");
  return page.evaluate(
    async ({ file, inputs, forget }) => {
      const worker = new Worker("assets/" + file, { type: "module" });
      const run = (input: string, id: number) =>
        new Promise<ScrubResult>((resolve, reject) => {
          const timeout = setTimeout(() => reject(new Error("Worker timed out at " + id)), 60_000);
          worker.onerror = (error) => reject(new Error(error.message));
          worker.onmessage = ({ data }: MessageEvent<WorkerResponse>) => {
            if (data.id !== id || data.kind === "progress") return;
            clearTimeout(timeout);
            if (data.kind === "error") reject(new Error(data.message));
            else if (data.kind !== "result" || data.warning)
              reject(new Error("Expected model inference at " + id));
            else resolve(data.result);
          };
          if (forget) worker.postMessage({ kind: "forget", id });
          worker.postMessage({ kind: "scrub", id, input });
        });
      try {
        const results: ScrubResult[] = [];
        for (const [id, input] of inputs.entries()) results.push(await run(input, id));
        return { results, isolated: crossOriginIsolated, cores: navigator.hardwareConcurrency };
      } finally {
        worker.terminate();
      }
    },
    { file: files[0]!, inputs: rows.map((row) => row.input), forget: clearCache },
  );
};

const desktop = async () => {
  const profile = mkdtempDisposableSync(join(tmpdir(), "leshy-edition-"));
  try {
    const app = await _electron.launch({
      executablePath: createRequire(import.meta.url)("electron"),
      args: [
        ".",
        "--user-data-dir=" + profile.path,
        "--use-mock-keychain",
        "--allow-pre-commit-input",
      ],
      timeout: 30_000,
    });
    try {
      const page = await app.firstWindow({ timeout: 15_000 });
      await page.waitForURL("app://leshy/");
      const version = await app.evaluate(() => process.versions.electron);
      return { version, ...(await scan(page, "dist")) };
    } finally {
      await app.close();
    }
  } finally {
    profile.remove();
  }
};

const demo = async () => {
  const directory = "website/public/demo";
  const origin = "https://leshy.invalid/demo/";
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ serviceWorkers: "block" });
    // Serve only the built files from disk. No HTTP server or external requests.
    const files = new Map<string, string>([[origin, directory + "/index.html"]]);
    for (const folder of ["", "assets/"]) {
      for (const file of readdirSync(directory + "/" + folder, { withFileTypes: true })) {
        if (file.isFile())
          files.set(origin + folder + file.name, directory + "/" + folder + file.name);
      }
    }
    await page.context().route("**/*", (route) => {
      const path = files.get(route.request().url());
      return path ? route.fulfill({ path }) : route.abort();
    });
    await page.goto(origin);
    return { version: browser.version(), ...(await scan(page, directory)) };
  } finally {
    await browser.close();
  }
};

const native = async (backend: string) => {
  const infer = await loadShipping(backend);
  const config = resolveConfig();
  const results: ScrubResult[] = [];
  for (const { input } of rows) {
    const entries = await predict(input, infer);
    if (!entries) throw new Error("Missing native inference");
    results.push(await scrub(input, { config, semantic: async () => restore(input, entries) }));
  }
  return results;
};

const spans = (result: ScrubResult) =>
  result.replacements.map(({ sourceStart, sourceEnd, type }) => ({
    start: sourceStart,
    end: sourceEnd,
    type,
  }));

const summarize = (results: ScrubResult[]) => {
  if (results.length !== rows.length) throw new Error("Missing results");
  const edition = benchmark();
  const audit = report();
  for (const [index, row] of rows.entries()) {
    const result = results[index]!;
    if (fresh) record(edition, fresh[index]!, spans(result));
    score(audit, row, result);
  }
  return {
    outputs: digest(results.map(digest)),
    edition: fresh ? edition.overall : undefined,
    audit: audit.counts,
  };
};

const changes = (before: ScrubResult[], after: ScrubResult[]) => {
  const events = (result: ScrubResult, index: number) => {
    const row = rows[index]!;
    const audit = report();
    score(audit, row, result);
    if (audit.counts.violations) throw new Error("Invalid output at " + index);
    const full = row.gold.map((mark) => {
      const single = report();
      score(single, { ...row, gold: [mark] }, result);
      return Number(single.counts.uncovered === 0);
    });
    return { full, ...audit.counts };
  };
  const counts = {
    gainedFull: 0,
    lostFull: 0,
    newlyUnsafe: 0,
    nowSafe: 0,
    newAlarm: 0,
    clearedAlarm: 0,
  };
  for (const [index, result] of after.entries()) {
    const a = events(before[index]!, index);
    const b = events(result, index);
    for (const [i, full] of b.full.entries()) {
      if (full > a.full[i]!) counts.gainedFull++;
      if (full < a.full[i]!) counts.lostFull++;
    }
    if (b.unsafeDocuments > a.unsafeDocuments) counts.newlyUnsafe++;
    if (b.unsafeDocuments < a.unsafeDocuments) counts.nowSafe++;
    if (b.falseAlarms > a.falseAlarms) counts.newAlarm++;
    if (b.falseAlarms < a.falseAlarms) counts.clearedAlarm++;
  }
  return counts;
};

const backend = process.argv[2];
if (backend !== "desktop" && backend !== "demo") throw new Error("Choose desktop or demo");
const { results, ...runtime } = backend === "desktop" ? await desktop() : await demo();
const reference = await native(backend);
const changed = (select: (result: ScrubResult) => unknown) =>
  results.filter((result, index) => digest(select(result)) !== digest(select(reference[index]!)))
    .length;
console.log(
  JSON.stringify(
    {
      backend,
      corpus,
      runtime,
      clearCache,
      changesFromNative: changes(reference, results),
      native: summarize(reference),
      worker: summarize(results),
      differentResults: changed((result) => result),
      differentOutputs: changed((result) => result.output),
      differentSpans: changed(spans),
    },
    null,
    2,
  ),
);
