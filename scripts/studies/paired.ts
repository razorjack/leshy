import { listControls } from "./list-controls.ts";
import { separatorCases } from "./separators.ts";
import { emptyLines, continuationValues, preservedContinuations } from "./empty-lines.ts";
import { bareLines, bareReferences } from "./bare-lines.ts";
import { bannerCases } from "./banners.ts";
import { accentCases } from "./accents.ts";
import { accentReport } from "./accent-score.ts";
import { fieldContinuations, fieldReadings, localizedFields } from "./localized-fields.ts";
import { localizedReport } from "./localized-score.ts";
import { reportedSpeech } from "./reported-speech.ts";
import { scriptReferences } from "./script-references.ts";
import { scriptReport, scriptChanges } from "./script-score.ts";
import { directDistractors, directReferences } from "./direct-reference.ts";
import { programValues } from "./program-values.ts";
import { programCases } from "./program-output.ts";
import { serviceAlarmGroups, serviceReport } from "./service-score.ts";
import { serviceCells, serviceOrder, servicePairs } from "./service-pairs.ts";
import { collisionCases } from "./collisions.ts";
import { readingCases } from "./readings.ts";
import { timelineCases } from "./timeline.ts";
import { bundleCases, bundleReport } from "./bundles.ts";
import { terminalSuffixCases, terminalSymbolCases } from "./terminal-symbols.ts";
import { widgetCases } from "./widgets.ts";
import { tradingFormCases } from "./trading-forms.ts";
import { counterpartCases } from "./counterparts.ts";
import { columnCases } from "./columns.ts";
import { revisionCases } from "./revisions.ts";
import { clockCases } from "./clocks.ts";
import { splitValueReport, terminalReport } from "./terminal-score.ts";
import { highlightCases } from "./highlight.ts";
import { headingCases } from "./headings.ts";
import { terminalCases } from "./terminal.ts";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { development, validation } from "../race/corpus.ts";
import { corpus } from "../benchmark/corpus.ts";
import { debugCorpus } from "../benchmark/v1/debug.ts";
import { contextProbes } from "./contexts.ts";
import { neighborProbes } from "./neighbors.ts";
import { encodingProbes } from "./encodings.ts";
import { predict, restore, type Prediction } from "../climb/evaluate.ts";
import { digest, report, score } from "../climb/score.ts";
import { distanceReport } from "./distance-score.ts";
import { qualifiedCases } from "./qualified.ts";
import { homonymCases } from "./homonyms.ts";
import { canonicalReport } from "./canonical-score.ts";
import { canonicalCases } from "./canonical.ts";
import { httpCases } from "./http.ts";
import { echoCases } from "./echoes.ts";
import { declarationCases } from "./declarations.ts";
import { businessCases } from "./business.ts";
import { distanceCases } from "./distance.ts";
import { statusCases } from "./statuses.ts";
import { diagnosticCases } from "./diagnostics.ts";
import { precisionCases } from "./precision.ts";
import { transferCases } from "./transfer.ts";
import { loadDemo, loadShipping } from "./shipping.ts";
import { loadWasm } from "./wasm-desktop.ts";
import { pairedChanges, touchedControl, type ControlledCase } from "./coverage-delta.ts";

const suites = new Map<string, () => ControlledCase[]>([
  ["empty-lines", () => emptyLines("development")],
  ["empty-lines-transfer", () => emptyLines("transfer")],
  ["continuation-values", continuationValues],
  ["continuation-preserve", preservedContinuations],
  ["list-controls", () => listControls("development")],
  ["list-controls-transfer", () => listControls("transfer")],
  ["separators", () => separatorCases("development")],
  ["separators-transfer", () => separatorCases("transfer")],
  ["bare-references", bareReferences],
  ["bare-lines", () => bareLines("development")],
  ["bare-lines-transfer", () => bareLines("transfer")],
  ["banner-person", () => bannerCases("person")],
  ["banner-technical", () => bannerCases("technical")],
  ["banner-key", () => bannerCases("key")],
  ["accents", () => accentCases("development")],
  ["accents-transfer", () => accentCases("transfer")],
  ["field-readings", fieldReadings],
  ["localized-continuations", fieldContinuations],
  ["localized", () => localizedFields("development")],
  ["localized-transfer", () => localizedFields("transfer")],
  ["localized-controls", () => localizedFields("controls")],
  ...serviceCells.map(({ name, rows }) => [`service-pairs-${name}`, rows] as const),
  ["speech-personal", () => reportedSpeech("personal")],
  ["speech-technical", () => reportedSpeech("technical")],
  ["speech-ambiguous", () => reportedSpeech("ambiguous")],
  ["scripts", () => scriptReferences("explore")],
  ["scripts-transfer", () => scriptReferences("transfer")],
  ["direct", () => directReferences("explore")],
  ["direct-transfer", () => directReferences("transfer")],
  ["direct-distractors", directDistractors],
  ["direct-swapped", () => directDistractors(true)],
  ["program-values", programValues],
  ["program", programCases],
  ["widgets", () => widgetCases("explore")],
  ["widgets-confirm", () => widgetCases("confirm")],
  ["development", development],
  ["validation", validation],
  ["contexts", contextProbes],
  ["neighbors", neighborProbes],
  ["encodings", encodingProbes],
  ["terminal", () => terminalCases("explore")],
  ["terminal-confirm", () => terminalCases("confirm")],
  ["headings", () => headingCases("explore")],
  ["headings-first", () => headingCases("explore", "first")],
  ["headings-second", () => headingCases("explore", "second")],
  ["headings-confirm", () => headingCases("confirm")],
  ["bundles", bundleCases],
  ["terminal-symbols", terminalSymbolCases],
  ["terminal-suffixes", terminalSuffixCases],
  ["highlight", highlightCases],
  ["revisions", () => revisionCases("explore")],
  ["revisions-confirm", () => revisionCases("confirm")],
  ["counterparts", () => counterpartCases("explore")],
  ["counterparts-confirm", () => counterpartCases("confirm")],
  ["trading-forms", () => tradingFormCases("explore")],
  ["trading-mixed", () => tradingFormCases("explore").filter((row) => row.format === "GmbH")],
  ["trading-lower", () => tradingFormCases("explore").filter((row) => row.format === "gmbh")],
  ["trading-upper", () => tradingFormCases("explore").filter((row) => row.format === "GMBH")],
  ["trading-forms-confirm", () => tradingFormCases("confirm")],
  ["columns", () => columnCases("explore")],
  ["columns-confirm", () => columnCases("confirm")],
  ["collisions-rotated", () => collisionCases("rotated")],
  ["collisions-shared", () => collisionCases("shared")],
  ["collisions-alias", () => collisionCases("alias")],
  ["service-order", () => serviceOrder("explore")],
  ["service-order-confirm", () => serviceOrder("confirm")],
  ["service-pairs", () => servicePairs("explore")],
  ["service-pairs-confirm", () => servicePairs("confirm")],
  ["readings", () => readingCases("explore")],
  ["readings-confirm", () => readingCases("confirm")],
  ["timeline", () => timelineCases("explore")],
  ["timeline-confirm", () => timelineCases("confirm")],
  ["clocks", () => clockCases("explore")],
  ["clocks-confirm", () => clockCases("confirm")],
  ["clocks-plain", () => clockCases("explore", "plain")],
  ["clocks-minute", () => clockCases("explore", "minute")],
  ["clocks-second", () => clockCases("explore", "second")],
  ["clocks-color", () => clockCases("explore", "color")],
  ["fresh", debugCorpus],
  ["original", () => corpus("test")],
  ["qualified", () => qualifiedCases("explore")],
  ["qualified-first", () => qualifiedCases("explore", "first")],
  ["qualified-second", () => qualifiedCases("explore", "second")],
  ["qualified-confirm", () => qualifiedCases("confirm")],
  ["homonyms", () => homonymCases("explore")],
  ["homonyms-confirm", () => homonymCases("confirm")],
  ["canonical", () => canonicalCases("explore")],
  ["canonical-confirm", () => canonicalCases("confirm")],
  ["http", () => httpCases("explore")],
  ["http-confirm", () => httpCases("confirm")],
  ["echoes", () => echoCases("explore")],
  ["echoes-confirm", () => echoCases("confirm")],
  ["declarations", () => declarationCases("explore")],
  ["declarations-confirm", () => declarationCases("confirm")],
  ["business", () => businessCases("explore")],
  ["business-confirm", () => businessCases("confirm")],
  ["distance", distanceCases],
  ["reworded", () => statusCases("reworded")],
  ["statuses", () => statusCases("explore")],
  ["statuses-confirm", () => statusCases("confirm")],
  ["diagnostics", () => diagnosticCases("explore")],
  ["diagnostics-confirm", () => diagnosticCases("confirm")],
  ["transfer", transferCases],
  ["explore", () => precisionCases("explore")],
  ["confirm", () => precisionCases("confirm")],
]);

const cases = (name: string) => {
  const generate = suites.get(name);
  if (!generate) throw new Error("Choose one of " + [...suites.keys()].join(", "));
  return generate();
};

// Each engine resolves its own defaults. This study assumes unchanged
// model selection, prompts, tokenization and inference thresholds.
const engine = async (root: string) => {
  const file = (path: string) => pathToFileURL(resolve(root, "src/core", path)).href;
  const { scrub }: typeof import("../../src/core/engine.ts") = await import(file("engine.ts"));
  const { resolveConfig }: typeof import("../../src/core/config.ts") = await import(
    file("config.ts")
  );
  const config = resolveConfig();
  const results = report();
  const hashes: string[] = [];
  let mixed = 0;
  const canonical = name?.startsWith("canonical") ? canonicalReport() : undefined;
  const terminal =
    name?.startsWith("terminal") || name === "highlight" ? terminalReport() : undefined;
  const splitValues = name === "terminal-suffixes" ? splitValueReport() : undefined;
  const bundles = name === "bundles" ? bundleReport() : undefined;
  const characters = name?.startsWith("scripts") ? scriptReport() : undefined;
  const services = name?.startsWith("service-pairs") ? serviceReport() : undefined;
  const distance = name === "distance" ? distanceReport() : undefined;
  const run = async (row: ControlledCase, predictions: Prediction[]) => {
    const { input } = row;
    const out = await scrub(input, { config, semantic: async () => restore(input, predictions) });
    const prior = results.counts.unsafeDocuments;
    score(results, row, out);
    const unsafe = prior !== results.counts.unsafeDocuments;
    splitValues?.record(row, out, unsafe);
    terminal?.record(row, out, unsafe);
    canonical?.record(row, predictions, row.gold.length > 0 ? unsafe : out.replacements.length > 0);
    const output = digest(out);
    hashes.push(output);
    bundles?.record(row, out.replacements);
    services?.record(row, out.replacements);
    characters?.record(row, out.replacements);
    distance?.record(row, predictions, out.replacements);
    if (touchedControl(row, out.replacements)) mixed++;
    return { spans: out.replacements, output, unsafe };
  };
  return {
    run,
    summary: () => ({
      ...results.counts,
      mixed,
      outputs: digest(hashes),
      splitValues: splitValues?.summary(),
      terminal: terminal?.summary(),
      bundles: bundles?.summary(),
      distance: distance?.summary(),
      services: services?.summary(),
      characters: characters?.groups,
      canonical: canonical?.summary(),
    }),
  };
};

const [backend, name, baseline, target = ".", ...extra] = process.argv.slice(2);
if (!backend || !name || !baseline)
  throw new Error("Expected backend, suite, baseline directory and optional candidate directory");
const compareWasm = target === "--compare-wasm";
if (extra.length || (target.startsWith("--") && !compareWasm))
  throw new Error("Choose a candidate directory or --compare-wasm");
if (compareWasm && backend !== "desktop" && backend !== "demo")
  throw new Error("--compare-wasm requires a native desktop or demo baseline");
const rows = cases(name);
const before = await engine(baseline);
const after = await engine(compareWasm ? baseline : target);
const runtime = async (model: string) => {
  if (model === "wasm") return loadWasm();
  if (model === "demo" || model === "demo-wasm") return loadDemo(model === "demo-wasm");
  return { infer: await loadShipping(model), release: undefined };
};
const { infer, release } = await runtime(backend);
const predictions: string[] = [];
const wasmPredictions: string[] = [];
let wasm: Awaited<ReturnType<typeof runtime>> | undefined;
const changes = pairedChanges();
const accents = name.startsWith("accents") ? accentReport() : undefined;
const localized =
  name.startsWith("localized") || name === "field-readings" ? localizedReport() : undefined;
const clusters = name.startsWith("scripts") ? scriptChanges() : undefined;
const grouped = name.startsWith("service-pairs-") ? serviceAlarmGroups() : undefined;
try {
  if (compareWasm) wasm = await runtime(backend === "desktop" ? "wasm" : "demo-wasm");
  for (const row of rows) {
    const entries = await predict(row.input, infer);
    if (!entries) throw new Error("Missing inference");
    predictions.push(digest(entries));
    const a = await before.run(row, entries);
    const next = wasm ? await predict(row.input, wasm.infer) : entries;
    if (!next) throw new Error("Missing WebAssembly inference");
    if (wasm) wasmPredictions.push(digest(next));
    const b = await after.run(row, next);
    changes.record(row, a, b);
    accents?.record(row, a, b);
    localized?.record(row, a, b);
    grouped?.record(row, a.spans, b.spans);
    clusters?.record(row, a.spans, b.spans);
  }
} finally {
  await Promise.all([release?.(), wasm?.release?.()]);
}
console.log(
  JSON.stringify(
    {
      backend,
      name,
      corpus: digest(rows),
      predictions: digest(predictions),
      wasmPredictions: compareWasm ? digest(wasmPredictions) : undefined,
      before: before.summary(),
      after: after.summary(),
      changes: changes.counts,
      accents: accents?.summary(),
      localized: localized?.summary(),
      grouped: grouped?.summary(),
      clusters: clusters?.counts,
    },
    null,
    2,
  ),
);
