/// <reference types="node" />
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { resolveConfig } from "../../src/core/config.ts";
import { scrub } from "../../src/core/engine.ts";
import { styles } from "../../src/core/detect/terminal.ts";
import type { Span } from "../../src/core/types.ts";
import { restore, type Prediction } from "../climb/evaluate.ts";
import { digest } from "../climb/score.ts";
import { desktopCases, desktopOutcome, type DesktopOutcome } from "./desktop-choice.ts";
import { pairedBatches } from "./desktop-replay.ts";
import { desktopReport } from "./desktop-report.ts";
import { desktopNym } from "./nym-config.ts";
import { modelView } from "./style-projection.ts";
import { localSpans } from "./local-reading.ts";
import { supplement, type Reading } from "./reading.ts";

const [cache, suite, directory, lineFile] = process.argv.slice(2);
if (!cache || !directory || !lineFile || (suite !== "shift-short" && suite !== "shift"))
  throw Error("Expected paired cache, development panel and output path");
const rows = desktopCases(suite);
const corpus = digest(rows);
const pairs = Array.from(pairedBatches(cache, rows));
const policies = new Map<string, Reading>();
for (const support of ["any", "overlap", "given", "either"] as const) {
  for (const minimum of [0.8, 0.95, 0.98, 0.995, 0.999])
    policies.set(support + "-" + minimum, { support, minimum });
}
policies.set("hybrid", { support: "either", minimum: 0.8, unconditional: 0.98 });
const lineCache = JSON.parse(readFileSync(lineFile, "utf8"));
if (digest(lineCache.records) !== lineCache.hash) throw Error("Damaged line cache");
const lines = new Map<string, [Prediction[], Prediction[]]>(lineCache.records);
mkdirSync(directory);
let header = true;
for (const model of ["gliner", "nym"] as const) {
  const { config, select } =
    model === "nym"
      ? desktopNym({})
      : { config: resolveConfig(), select: (_input: string, spans: Span[]) => spans };
  const results = new Map<string, DesktopOutcome[]>(
    [
      "raw",
      "visible",
      "union",
      ...policies.keys(),
      ...Array.from(policies.keys(), (name) => "line-" + name),
    ].map((k) => [k, []]),
  );
  const changes = new Map<string, number>();
  const sameSpan = new Map<string, number>();
  const predictions = rows.map(({ input }, i) => {
    const p = pairs[i]![model === "gliner" ? 0 : 1];
    if (!p) throw Error("Failed model request");
    return select(input, restore(input, p));
  });
  for (const [i, row] of rows.entries()) {
    const input = row.input;
    const source = i - (i % 5);
    const view = modelView(input);
    if (rows[source]!.input !== view.text) throw Error("Unmatched rendering");
    const raw = predictions[i]!,
      visible = predictions[source]!;
    const projected = visible.map(view.project);
    const variants = new Map<string, Span[]>([
      ["raw", raw],
      ["visible", projected],
      ["union", row.format === "plain" ? raw : raw.concat(projected)],
    ]);
    const local = await localSpans(view.text, async (text) => {
      const item = lines.get(digest(text));
      if (!item) throw Error("Missing line in cache");
      return select(text, restore(text, item[model === "gliner" ? 0 : 1]));
    });
    for (const [variant, policy] of policies) {
      variants.set(variant, view.text === input ? raw : supplement(input, raw, visible, policy));
      variants.set(
        "line-" + variant,
        view.text === input && !/[\r\n]/.test(input) ? raw : supplement(input, raw, local, policy),
      );
    }
    const seen = new Map<string, { outcome: DesktopOutcome; mappings: string[] }>();
    let original: string[] = [];
    for (const [variant, spans] of variants) {
      const key = digest(spans);
      let observation = seen.get(key);
      if (!observation) {
        const result = await scrub(input, { config, semantic: async () => spans });
        if (styles(input) !== styles(result.output)) throw Error("Styling changed");
        const mappings = result.replacements.map((r) =>
          digest([r.sourceStart, r.sourceEnd, r.type, r.fake]),
        );
        observation = { outcome: desktopOutcome(row, result), mappings };
        seen.set(key, observation);
      }
      if (variant === "raw") original = observation.mappings;
      const missing = original.filter((m) => !observation.mappings.includes(m)).length;
      changes.set(variant, (changes.get(variant) ?? 0) + missing);
      if (missing) {
        const previous = results.get("raw")![i]!.ranges;
        const changed = previous.filter(
          ([start, end], j) =>
            !observation.mappings.includes(original[j]!) &&
            observation.outcome.ranges.some(([a, b]) => a === start && b === end),
        ).length;
        sameSpan.set(variant, (sameSpan.get(variant) ?? 0) + changed);
      }
      results.get(variant)!.push(observation.outcome);
    }
  }
  const pass = (variant: string) => {
    const records = results.get(variant)!;
    return { model, suite, records, corpus, outputs: digest(records.map((r) => r.output)) };
  };
  const raw = pass("raw");
  for (const variant of results.keys()) {
    const after = pass(variant);
    const { candidate, delta } = desktopReport(rows, raw, after);
    const summary = {
      model,
      suite,
      variant,
      ...candidate,
      ...delta,
      changedMappings: changes.get(variant),
      sameRangeChanged: sameSpan.get(variant) ?? 0,
      outputs: after.outputs,
    };
    if (header) console.log(Object.keys(summary).join(","));
    header = false;
    console.log(Object.values(summary).join(","));
    if (
      [
        "raw",
        "visible",
        "union",
        "hybrid",
        "line-hybrid",
        "line-either-0.8",
        "line-overlap-0.8",
      ].includes(variant)
    )
      writeFileSync(join(directory, model + "-" + variant + ".json"), JSON.stringify(after), {
        flag: "wx",
      });
  }
}
