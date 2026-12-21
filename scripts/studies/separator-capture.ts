/// <reference types="node" />
import assert from "node:assert/strict";
import { appendFileSync, writeFileSync } from "node:fs";
import { digest } from "../climb/score.ts";
import { loadPaired } from "./coordinate-capture.ts";
import { separatorCases } from "./separator-cases.ts";

const [author, file] = process.argv.slice(2);
assert(author && file);
const rows = separatorCases(author);
console.log(author, rows.length, digest(rows));
writeFileSync(file, "", { flag: "wx" });
const model = await loadPaired();
try {
  for (const [i, row] of rows.entries()) {
    const start = performance.now();
    const { original, windows } = await model.pair(row.input);
    appendFileSync(
      file,
      JSON.stringify({
        i,
        input: digest(row.input),
        original,
        windows,
        ms: performance.now() - start,
      }) + "\n",
    );
    if ((i + 1) % 512 === 0) console.log(i + 1);
  }
} finally {
  await model.release();
}
