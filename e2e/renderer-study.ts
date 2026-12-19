import { mkdtempDisposableSync, readdirSync } from "node:fs";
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

import type { Case } from "../scripts/climb/data.ts";
import { bundleCases } from "../scripts/studies/bundles.ts";
import { paragraphCases } from "../scripts/studies/paragraphs.ts";
import { highlightCases } from "../scripts/studies/highlight.ts";
import { terminalSymbolCases } from "../scripts/studies/terminal-symbols.ts";
import { terminalCases } from "../scripts/studies/terminal.ts";
import { revisionCases } from "../scripts/studies/revisions.ts";
import { columnCases } from "../scripts/studies/columns.ts";
import { headingCases } from "../scripts/studies/headings.ts";
import { serviceOrder, servicePairs } from "../scripts/studies/service-pairs.ts";
import { timelineCases } from "../scripts/studies/timeline.ts";
import { readingCases } from "../scripts/studies/readings.ts";
import { clockCases } from "../scripts/studies/clocks.ts";
import { widgetCases } from "../scripts/studies/widgets.ts";
import { precisionCases } from "../scripts/studies/precision.ts";
import { editCases, editReport } from "../scripts/studies/worker-edits.ts";
import { accentCases } from "../scripts/studies/accents.ts";
import { bareLines, bareReferences } from "../scripts/studies/bare-lines.ts";
import {
  emptyLines,
  continuationValues,
  preservedContinuations,
} from "../scripts/studies/empty-lines.ts";
import { nodeRecords } from "../scripts/studies/node-records.ts";
import {
  fieldContinuations,
  fieldReadings,
  localizedFields,
} from "../scripts/studies/localized-fields.ts";

const suites = new Map<string, [() => Case[], string]>([
  [
    "--window-edits",
    [editCases, "35a6a62307e6d7a777231fc27cf981e43f40018216e9d0c15598c36f0865d0dd"],
  ],
  [
    "--accents-transfer",
    [
      () => accentCases("transfer"),
      "dd1a4cff63dbe79e18c3d72a93b33f2abd2150a5b455662d71e4a214ff93bcb1",
    ],
  ],
  [
    "--bare-transfer",
    [
      () => bareLines("transfer"),
      "1a893e18977a5b7cbee559b4f6a339c24ccea78f52bae0456ac14a271413c756",
    ],
  ],
  [
    "--bare-references",
    [bareReferences, "30b2e1499aef697cc783bcd490acf179b9ac5bcd8b398abd748f47ad6376e4a0"],
  ],
  [
    "--empty-transfer",
    [
      () => emptyLines("transfer"),
      "23734d54c3de1127e2da8e2637f7f1e19c5e6ca876440431b27c7a32564cbe2f",
    ],
  ],
  [
    "--continuation-values",
    [continuationValues, "19dacf486fbd444de72dd2826ef4139f1557959da1c6131cd749121d622a03ce"],
  ],
  [
    "--preserved-continuations",
    [preservedContinuations, "ff4f7e71335fcbfb5cff913c29bf79d5442c8f7046d53e4d121798d8a08bfe3d"],
  ],
  [
    "--node-transfer",
    [
      () => nodeRecords("transfer"),
      "8b77c95d4193b77a7be8b16fa5e7b1b7e3bb69c9757f72383df5cdf8e3a5585f",
    ],
  ],
  [
    "--localized-transfer",
    [
      () => localizedFields("transfer"),
      "5650d22a2be471c9822b1fb1e017e49c33b2bd4891eeebd3117908ba5f0f6e6f",
    ],
  ],
  [
    "--field-continuations",
    [fieldContinuations, "b9b5422bb0799eace23b8aa8ae3fd34ca54fa06277084b90aaad83c0e73179b1"],
  ],
  [
    "--field-readings",
    [fieldReadings, "9b002442ca4ef932e7aa8a4df6671055e981dc15c1c6d4b736dea2bc7b1a6866"],
  ],
  [
    "--validation",
    [validation, "2866289bad6a2beaefa23b4e8ffb9a924e44dd1ce340a5914a8d34ea251a2558"],
  ],
  ["--bundles", [bundleCases, "39367cb54e2cda07f5bf24009e0c07695672becfd83b0401226e201a43af736a"]],
  [
    "--paragraphs",
    [paragraphCases, "e3b21667d37f4a1c769a18f779f4c10f4ea3cdb92903a9373ef8e66aeed1b6d7"],
  ],
  [
    "--highlight",
    [highlightCases, "66d870e717276285c510c74a45bcf275c2101e7f7badc2d21dc6f2b8ddad6b2b"],
  ],
  [
    "--terminal-symbols",
    [terminalSymbolCases, "20fbd2911149fa4a8c4a777136f53552f3b4a23ae595461ff55764c67721c655"],
  ],
  [
    "--terminal",
    [
      () => terminalCases("explore"),
      "3526f2f95e7213cf7ab2488c2cd5453b9288a52586d0828d816585eaed89f88b",
    ],
  ],
  [
    "--revisions",
    [
      () => revisionCases("explore"),
      "022c6f5a399cfad4f06da1893b76187fa066c64b28aa692b503c8af1bbecfd2e",
    ],
  ],
  [
    "--columns",
    [
      () => columnCases("explore"),
      "1e3eebec7f039996298b447e98023af773c9727f506fd5c39deb25c8556764ee",
    ],
  ],
  [
    "--headings",
    [
      () => headingCases("explore"),
      "65272817babfc98eb633068c39a71c59e3d482f7de44daf69ae51496801b3dfa",
    ],
  ],
  [
    "--clocks",
    [
      () => clockCases("explore"),
      "10805d26cd19295940e5f53c33c80e32760098cd9f239146f2c76b4ac666afef",
    ],
  ],
  [
    "--explore",
    [
      () => precisionCases("explore"),
      "d0f330d9d66343469d35f4756b392f3f6b0692ff2a44969e27716b90b4379079",
    ],
  ],
  [
    "--widgets-confirm",
    [
      () => widgetCases("confirm"),
      "ec9070718a74847c50dd54a040173d6038107864841f2eb8f88e1099567e273b",
    ],
  ],
  [
    "--service-order-confirm",
    [
      () => serviceOrder("confirm"),
      "c05a752d11dc36a5d452a279662013b32c55743420561f9a5a8e1d6f583f2c82",
    ],
  ],
  [
    "--service-pairs-confirm",
    [
      () => servicePairs("confirm"),
      "3e05d36496a0d6981c719b0efe747c71b0f47b2680ce854dc493429e6e5a75d5",
    ],
  ],
  [
    "--timeline-confirm",
    [
      () => timelineCases("confirm"),
      "a0a584e9a8249668ba74b428ff4c0973d52823661d851324f4b54bed410d21c1",
    ],
  ],
  [
    "--readings-confirm",
    [
      () => readingCases("confirm"),
      "579a5e8e251f85dfb7b8bec58fbbdc75226460a9bd1f648025204fc76f07d4e3",
    ],
  ],
  [
    "--clocks-confirm",
    [
      () => clockCases("confirm"),
      "b3215df0506a03ce0ed386d2d87772757694689e18a4f993c0d0cdf39b68e677",
    ],
  ],
  [
    "--terminal-confirm",
    [
      () => terminalCases("confirm"),
      "e413885fc494359aafc28f6ba6b8dc3cca74dbfa5fb94b771c68e6bf48588a30",
    ],
  ],
  [
    "--confirm",
    [
      () => precisionCases("confirm"),
      "e34a3336665acc3233965aa8df2ee1c2ce53277890647db9026093076f7df0e8",
    ],
  ],
]);
const options = process.argv.slice(3);
const clearCache = options.includes("--forget");
const requested = options.filter((option) => option !== "--forget");
const suite = suites.get(requested[0] ?? "");
if (requested.length > 1 || (requested.length && !suite))
  throw new Error("Choose at most one of " + [...suites.keys()].join(", "));
const fresh = suite ? undefined : debugCorpus();
const rows = suite ? suite[0]() : fresh!;
const corpus = digest(rows);
const expected = suite?.[1] ?? "c644caca7607c648ab6c56b1cd5ea0bd1a63b2ab4d7f9b971f7c40bbb4e03244";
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
    // Let Playwright load the local Electron package so it can attach
    // before app readiness and window creation.
    const app = await _electron.launch({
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
// Compare two worker histories directly. A native replay cannot establish
// whether a window retained from an earlier edit affected this worker.
if (requested[0] === "--window-edits") {
  const worker = summarize(results);
  if (worker.audit.violations) throw Error("Invalid edit output");
  console.log(
    JSON.stringify(
      {
        backend,
        suite: "window-edits",
        corpus,
        runtime,
        clearCache,
        worker,
        edits: editReport(rows, results),
      },
      null,
      2,
    ),
  );
} else {
  const reference = await native(backend);
  const changed = (select: (result: ScrubResult) => unknown) =>
    results.filter((result, index) => digest(select(result)) !== digest(select(reference[index]!)))
      .length;
  console.log(
    JSON.stringify(
      {
        backend,
        suite: requested[0]?.slice(2) ?? "fresh",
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
}
