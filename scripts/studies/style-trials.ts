/// <reference types="node" />
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { resolveConfig } from "../../src/core/config.ts";
import { scrub } from "../../src/core/engine.ts";
import { styles } from "../../src/core/detect/terminal.ts";
import type { Span } from "../../src/core/types.ts";
import { digest } from "../climb/score.ts";
import { loadModels } from "../race/cache.ts";
import { candidate } from "../race/tracks/nym.ts";
import { desktopCases, desktopOutcome, type DesktopOutcome } from "./desktop-choice.ts";
import { modelView } from "./style-projection.ts";

const [suite, directory] = process.argv.slice(2);
if (!suite || !directory) throw Error("Expected suite and output directory");
const rows = desktopCases(suite).filter((row) => styles(row.input));
if (!rows.length) throw Error("No color inputs");
mkdirSync(directory);
const models = await loadModels();
const nym = candidate.build(candidate.defaults);
const gliner = resolveConfig();
for (const model of ["gliner", "nym"] as const) {
  const config = model === "nym" ? nym.config : gliner;
  const read = async (input: string) => {
    const spans = await models[model](input);
    return model === "nym" ? nym.select(input, () => spans) : spans;
  };
  const reports: Record<string, DesktopOutcome[]> = { raw: [], visible: [], union: [] };
  const orders: Record<string, number> = { raw: 0, visible: 0, union: 0 };
  for (const row of rows) {
    const { input } = row;
    const view = modelView(input);
    const raw = await read(input);
    const visible = (await read(view.text)).map(view.project);
    const union = raw.concat(visible);
    const record = async (name: string, spans: Span[]) => {
      const result = await scrub(input, { config, semantic: async () => spans });
      if (styles(input) !== styles(result.output)) orders[name] = orders[name]! + 1;
      reports[name]!.push(desktopOutcome(row, result));
    };
    await record("raw", raw);
    await record("visible", visible);
    await record("union", union);
  }
  for (const [name, records] of Object.entries(reports)) {
    const outputs = digest(records.map((r) => r.output));
    writeFileSync(
      join(directory, model + "-" + name + ".json"),
      JSON.stringify({
        suite: "styled-" + suite,
        model,
        orders: orders[name],
        corpus: digest(rows),
        outputs,
        records,
      }),
      { flag: "wx" },
    );
    console.log(model, name, rows.length, orders[name], outputs);
  }
}
