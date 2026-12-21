/// <reference types="node" />
import assert from "node:assert/strict";
import { appendFileSync, writeFileSync } from "node:fs";
import { digest } from "../climb/score.ts";
import { loadPaired } from "./coordinate-capture.ts";
import { crossingCases } from "./crossing-cases.ts";

const file = process.argv[2];
assert(file);
const rows = crossingCases();
console.log(rows.length, digest(rows));
writeFileSync(file, "", { flag: "wx" });
const model = await loadPaired();
try {
  let words = 0;
  for (const [i, row] of rows.entries()) {
    const output = await model.pair(row.input);
    assert.equal(output.windows.length, 1);
    const window = output.windows[0]!;
    if (row.format === "spaced0") words = window.words;
    const fused =
      row.format.startsWith("adjacent") &&
      /^[\p{L}\p{N}]/u.test(row.input.trimStart().replaceAll("\x1b[0m", ""));
    assert.equal(window.words, words - Number(fused));
    assert.equal(window.skipped, 4);
    appendFileSync(file, JSON.stringify({ i, input: digest(row.input), ...output }) + "\n");
  }
} finally {
  await model.release();
}
