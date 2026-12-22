import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { loadPaired } from "../coordinate-capture.ts";
import { loadNym } from "../budget-capture.ts";
import { predict } from "../../climb/evaluate.ts";
import { digest } from "../../climb/score.ts";
import { programs, emissions } from "./programs.ts";
import { raw } from "./raw.ts";
import type { Observed } from "../style-order.ts";

const [dir, mode] = process.argv.slice(2);
assert(dir);
assert(!mode || mode === "raw");
const glinerShapes: number[][] = [],
  nymShapes: number[][] = [];
const gliner = await loadPaired((s) => glinerShapes.push(s));
const nym = await loadNym((s) => nymShapes.push(s));
try {
  for (const program of mode ? (["raw"] as const) : programs) {
    const rows = program === "raw" ? raw().flat() : emissions(program).flat();
    const data: Observed[] = [];
    for (const { input } of rows) {
      const { original, aligned, windows } = await gliner.pair(input);
      const entries = await predict(input, nym.infer);
      assert(entries && glinerShapes.length && nymShapes.length);
      data.push({
        original,
        aligned,
        nym: entries,
        windows: digest(windows),
        glinerShapes: glinerShapes.splice(0),
        nymShapes: nymShapes.splice(0),
      });
    }
    const hash = digest(data),
      corpus = digest(rows);
    writeFileSync(dir + "/" + program + ".json", JSON.stringify({ corpus, data, hash }), {
      flag: "wx",
    });
    console.log(program, rows.length, corpus, hash);
  }
} finally {
  await gliner.release();
  await nym.release();
}
