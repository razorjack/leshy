/// <reference types="node" />
import assert from "node:assert/strict";
import { appendFileSync, writeFileSync } from "node:fs";
import { digest } from "../climb/score.ts";
import { loadPaired } from "./coordinate-capture.ts";
import { extensionCases } from "./extension-cases.ts";

const [author, file] = process.argv.slice(2);
assert(author && file);
const rows = extensionCases(author);
console.log(author, rows.length, digest(rows));
const model = await loadPaired();
try {
  writeFileSync(file, "", { flag: "wx" });
  for (const [i, row] of rows.entries()) {
    const start = performance.now();
    const result = await model.pair(row.input);
    if (row.format === "window") assert(result.windows.length >= 2);
    if (row.format === "plain") assert.deepEqual(result.original, result.aligned);
    appendFileSync(
      file,
      JSON.stringify({ i, input: digest(row.input), ...result, ms: performance.now() - start }) +
        "\n",
    );
    if ((i + 1) % 248 === 0) console.log(author, i + 1);
  }
} finally {
  await model.release();
}
