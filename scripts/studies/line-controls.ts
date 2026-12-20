/// <reference types="node" />
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { scrub } from "../../src/core/engine.ts";
import { styles } from "../../src/core/detect/terminal.ts";
import type { Span } from "../../src/core/types.ts";
import { verifyWeights } from "../climb/identity.ts";
import { nymSmall } from "../climb/predict.ts";
import { digest } from "../climb/score.ts";
import { precisionCases, type PrecisionCase } from "./precision.ts";
import { echoCases } from "./echoes.ts";
import { headingCases } from "./headings.ts";
import { homonymCases } from "./homonyms.ts";
import { servicePairs } from "./service-pairs.ts";
import { timelineCases } from "./timeline.ts";
import { desktopOutcome, type DesktopOutcome } from "./desktop-choice.ts";
import { desktopReport } from "./desktop-report.ts";
import { modelView } from "./style-projection.ts";
import { localSpans } from "./local-reading.ts";
import { desktopNym } from "./nym-config.ts";
import { supplement, type Reading } from "./reading.ts";

const suites = {
  servicePairs,
  homonymCases,
  headingCases,
  echoCases,
  timelineCases,
  precisionCases,
};
const policy: Reading = { support: "either", minimum: 0.8, unconditional: 0.98 };
const { config, select } = desktopNym({});
const evaluate = async (row: PrecisionCase, spans: Span[]) => {
  const result = await scrub(row.input, { config, semantic: async () => spans });
  const record = desktopOutcome(row, result);
  if (record.nested || record.violations || styles(row.input) !== styles(result.output))
    throw Error("Invalid output on " + row.id);
  const mappings = result.replacements.map((r) =>
    digest([r.sourceStart, r.sourceEnd, r.type, r.fake]),
  );
  return { record, mappings };
};

const mappingChanges = (
  a: Awaited<ReturnType<typeof evaluate>>,
  b: Awaited<ReturnType<typeof evaluate>>,
) => {
  let displaced = 0;
  let sameRangeChanged = 0;
  for (const [i, key] of a.mappings.entries()) {
    if (b.mappings.includes(key)) continue;
    const [start, end] = a.record.ranges[i]!;
    if (b.record.ranges.some(([x, y]) => x === start && y === end)) sameRangeChanged++;
    else displaced++;
  }
  return { displaced, sameRangeChanged };
};

// A whole-document prediction can supply support or suppress a duplicate.
// It cannot turn an ineligible line span into a complete, high-scoring name.
export const possibleAddition = (input: string, spans: Span[]) =>
  supplement(input, [], spans, { support: "any", minimum: policy.minimum }).length > 0;

const screen = async (rows: PrecisionCase[], predict: Awaited<ReturnType<typeof nymSmall>>) => {
  const cache = new Map<string, Span[]>();
  const read = async (text: string) => {
    const prior = cache.get(text);
    if (prior) return prior;
    const value = select(text, await predict(text));
    cache.set(text, value);
    return value;
  };
  const subset: PrecisionCase[] = [];
  const raw: DesktopOutcome[] = [],
    line: DesktopOutcome[] = [];
  const metrics = { eligible: 0, possible: 0, displaced: 0, sameRangeChanged: 0 };
  for (const row of rows) {
    const { input } = row;
    const visible = modelView(input).text;
    if (visible === input && !/[\r\n]/.test(input)) continue;
    let eligible = false;
    const local = await localSpans(visible, (text) => {
      eligible = true;
      return read(text);
    });
    if (eligible) metrics.eligible++;
    if (!possibleAddition(input, local)) continue;
    metrics.possible++;
    const original = select(input, await predict(input));
    const extra = supplement(input, original, local, policy);
    if (extra.length === original.length) continue;
    const a = await evaluate(row, original);
    const b = await evaluate(row, extra);
    const changes = mappingChanges(a, b);
    metrics.displaced += changes.displaced;
    metrics.sameRangeChanged += changes.sameRangeChanged;
    subset.push(row);
    raw.push(a.record);
    line.push(b.record);
  }
  return { subset, raw, line, metrics, uniqueLines: cache.size };
};

const run = async (directory: string) => {
  mkdirSync(directory);
  await verifyWeights("nym-small");
  const predict = await nymSmall(1);
  let header = true;
  for (const [suite, generate] of Object.entries(suites)) {
    const rows = generate("explore");
    const { subset, raw, line, metrics, uniqueLines } = await screen(rows, predict);
    const corpus = digest(subset);
    const pass = (model: string, records: DesktopOutcome[]) => ({
      suite,
      model,
      corpus,
      records,
      outputs: digest(records.map((r) => r.output)),
    });
    const before = pass("nym", raw),
      after = pass("nym-line", line);
    const { delta, baseline } = desktopReport(subset, before, after);
    const row = {
      suite,
      documents: rows.length,
      uniqueLines,
      ...metrics,
      comparedClean: baseline.clean,
      ...delta,
      inputs: digest(rows),
      corpus,
      before: before.outputs,
      after: after.outputs,
    };
    writeFileSync(
      join(directory, suite + ".json"),
      JSON.stringify({ ids: subset.map((r) => r.id), before, after }),
      { flag: "wx" },
    );
    if (header) console.log(Object.keys(row).join(","));
    header = false;
    console.log(Object.values(row).join(","));
  }
};

if (import.meta.main) {
  const directory = process.argv[2];
  if (!directory) throw Error("Supply a new destination directory");
  await run(directory);
}
