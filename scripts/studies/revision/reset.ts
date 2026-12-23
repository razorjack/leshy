import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { loadPaired } from "../coordinate-capture.ts";
import { digest } from "../../climb/score.ts";
import { revisionSuites } from "./worker-inputs.ts";

const [dir] = process.argv.slice(2);
assert(dir);
const rows = revisionSuites().find((s) => s.name === "reset")!.rows;
const model = await loadPaired();
const data = [];
try {
  for (const { input } of rows) {
    data.push((await model.pair(input)).original);
    if (data.length % 96 === 0) console.log(data.length);
  }
} finally {
  await model.release();
}
writeFileSync(
  dir + "/reset.json",
  JSON.stringify({ data, corpus: digest(rows), hash: digest(data) }),
  { flag: "wx" },
);
