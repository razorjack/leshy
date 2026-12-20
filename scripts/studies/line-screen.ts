/// <reference types="node" />
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { styles } from "../../src/core/detect/terminal.ts";
import { scrub } from "../../src/core/engine.ts";
import type { Span } from "../../src/core/types.ts";
import { restore } from "../climb/evaluate.ts";
import { verifyWeights } from "../climb/identity.ts";
import { nymSmall } from "../climb/predict.ts";
import { digest } from "../climb/score.ts";
import { desktopCases, desktopOutcome, type DesktopOutcome } from "./desktop-choice.ts";
import { pairedBatches } from "./desktop-replay.ts";
import { desktopReport, readDesktopPass } from "./desktop-report.ts";
import { localSpans } from "./local-reading.ts";
import { desktopNym } from "./nym-config.ts";
import { supplement, type Reading } from "./reading.ts";
import { modelView } from "./style-projection.ts";

const [directory, ...panels] = process.argv.slice(2);
if (!directory || !panels.length || panels.length % 2)
  throw Error("Expected output directory and cache/reference pairs");
mkdirSync(directory);
await verifyWeights("nym-small");
const predict = await nymSmall(1);
const { config, select } = desktopNym({});
const lineCache = new Map<string, Span[]>();
const read = async (text: string) => {
  const prior = lineCache.get(text);
  if (prior) return prior;
  const spans = select(text, await predict(text));
  lineCache.set(text, spans);
  return spans;
};
const variants = new Map<string, Reading>([
  ["hybrid", { support: "either", minimum: 0.8, unconditional: 0.98 }],
  ["overlap", { support: "overlap", minimum: 0.8 }],
  ["strict", { support: "overlap", minimum: 0.98 }],
  ["given", { support: "given", minimum: 0.95 }],
  ["confident", { support: "any", minimum: 0.98 }],
]);
let header = true;
for (let i = 0; i < panels.length; i += 2) {
  const prior = readDesktopPass(panels[i + 1]!);
  const suite = prior.suite;
  if (!["history", "develop", "validation", "printed", "incidents"].includes(suite))
    throw Error("Expected a previously opened panel");
  const rows = desktopCases(suite);
  const pairs = Array.from(pairedBatches(panels[i]!, rows));
  if (
    digest(pairs.map((p) => digest(p[1]))) !== prior.predictions ||
    digest(rows) !== prior.corpus ||
    prior.model !== "nym"
  )
    throw Error("Incompatible baseline");
  const outputs = new Map<string, DesktopOutcome[]>(
    Array.from(variants.keys(), (name) => [name, []]),
  );
  const before = lineCache.size;
  for (const [index, row] of rows.entries()) {
    const raw = select(row.input, restore(row.input, pairs[index]![1]!));
    const visible = modelView(row.input).text;
    const local =
      visible === row.input && !/[\r\n]/.test(visible) ? [] : await localSpans(visible, read);
    const baseline = prior.records[index]!;
    if (!baseline || baseline.violations || baseline.nested) throw Error("Invalid reference");
    const seen = new Map([[digest(raw), baseline]]);
    for (const [name, policy] of variants) {
      const combined = supplement(row.input, raw, local, policy);
      const key = digest(combined);
      if (!seen.has(key)) {
        const result = await scrub(row.input, { config, semantic: async () => combined });
        if (styles(row.input) !== styles(result.output)) throw Error("Style command changed");
        seen.set(key, desktopOutcome(row, result));
      }
      outputs.get(name)!.push(seen.get(key)!);
    }
  }
  for (const [model, records] of outputs) {
    const after = {
      suite,
      model,
      corpus: prior.corpus,
      records,
      outputs: digest(records.map((r) => r.output)),
    };
    const { candidate, delta } = desktopReport(rows, prior, after);
    const row = {
      suite,
      model,
      ...candidate,
      ...delta,
      before: prior.outputs,
      after: after.outputs,
    };
    if (header) console.log(Object.keys(row).join(","));
    header = false;
    console.log(Object.values(row).join(","));
    writeFileSync(join(directory, model + "-" + suite + ".json"), JSON.stringify(after), {
      flag: "wx",
    });
  }
  console.error(suite, lineCache.size - before, "additional lines", new Date().toISOString());
}
