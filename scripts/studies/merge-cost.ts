/// <reference types="node" />
import { readFileSync } from "node:fs";
import userConfig from "../../leshy.config.ts";
import { resolveConfig } from "../../src/core/config.ts";
import { restore, type Prediction } from "../climb/evaluate.ts";
import { digest } from "../climb/score.ts";
import { desktopOutcome } from "./desktop-choice.ts";
import { readDesktopPass } from "./desktop-report.ts";
import { desktopNym } from "./nym-config.ts";
import { seedLab } from "./seed-factor.ts";
import { transferPanel } from "./transfer-panel.ts";
import { comparePanel } from "./transfer-report.ts";

const rows = transferPanel();
const baseline = await seedLab(),
  separated = await seedLab(true);
let header = true;
for (const file of process.argv.slice(2)) {
  const a = readDesktopPass(file);
  const { trace, traceDigest } = JSON.parse(readFileSync(file, "utf8")) as {
    trace: Prediction[][];
    traceDigest: string;
  };
  if (
    a.corpus !== digest(rows) ||
    traceDigest !== digest(trace) ||
    trace.length !== rows.length ||
    !["gliner-trace", "nym-trace"].includes(a.model)
  )
    throw Error("Wrong trace");
  const nym = desktopNym(userConfig);
  const config = a.model === "nym-trace" ? nym.config : resolveConfig(userConfig);
  const records = [];
  for (const [i, row] of rows.entries()) {
    const semantic = async () => {
      const spans = restore(row.input, trace[i]!);
      return a.model === "nym-trace" ? nym.select(row.input, spans) : spans;
    };
    const run = async (engine: typeof baseline) =>
      desktopOutcome(row, await engine.scrub(row.input, { config, semantic }));
    if (digest(await run(baseline)) !== digest(a.records[i])) throw Error("Baseline mismatch");
    records.push(await run(separated));
  }
  const b = {
    ...a,
    model: a.model + "-no-glue",
    records,
    outputs: digest(records.map((r) => r.output)),
  };
  for (const row of comparePanel(rows, a, b)) {
    if (!["all", "block", "target", "plain"].includes(row.group)) continue;
    if (header) console.log(Object.keys(row).join(","));
    header = false;
    console.log(Object.values(row).join(","));
  }
}
