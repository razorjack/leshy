/// <reference types="node" />
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";

const [header, ...lines] = readFileSync("docs/research/budgets/application.csv", "utf8")
  .trim()
  .split("\n");
const fields = header!.split(",");
const record = (prefix: string) => {
  const rows = lines.filter((line) => line.startsWith(prefix + ",target,"));
  assert.equal(rows.length, 1);
  const cells = rows[0]!.split(",");
  return Object.fromEntries(fields.map((key, i) => [key, Number(cells[i])]));
};
const left = record("aligned,labels");
const right = record("nym,default");
const names = ["Full", "Partial", "Whole", "Total"];
const sizes = ["full", "partial", "whole"];
const keys = ["C", "P", "W"];
const svg = [
  '<svg xmlns="http://www.w3.org/2000/svg" width="876" height="366" viewBox="0 0 876 366" role="img" aria-labelledby="title description">',
  '<title id="title">Paired coverage of 139 individually highlighted values</title>',
  '<desc id="description">Rows show aligned GLiNER with per-label thresholds. Columns show Nym Small. Of 93 and 95 full matches, 68 were common. Switching to Nym introduced 12 whole misses and restored some coverage on 35.</desc>',
  '<rect width="876" height="366" fill="white"/>',
  '<g font-family="Helvetica, Arial, sans-serif" font-size="17" fill="#16293a">',
  '<text x="24" y="33" font-weight="bold">Aligned GLiNER X-Small</text>',
  '<text x="24" y="58" fill="#476071">Per-label thresholds</text>',
  '<text x="519" y="33" font-weight="bold" text-anchor="middle">Nym Small</text>',
  '<path d="M288 45H750 M24 82H852 M24 256H852 M754 52V313" stroke="#b8c6ce"/>',
];
const mid = (i: number) => (i === 3 ? 803 : 365 + i * 154);
const matrix = keys.map((x) => keys.map((y) => left[x + y]!));
const total = (v: number[]) => v.reduce((a, b) => a + b, 0);
for (const [i, name] of names.entries()) {
  const y = 118 + i * 57;
  svg.push(
    '<text text-anchor="middle" x="' + mid(i) + '" y="70">' + name + "</text>",
    '<text x="24" y="' + y + '">' + name + "</text>",
  );
  if (i < 3) {
    assert.equal(total(matrix[i]!), left[sizes[i]!]!);
    assert.equal(total(matrix.map((row) => row[i]!)), right[sizes[i]!]!);
  }
  for (let j = 0; j < 4; j++) {
    const x = mid(j);
    let count = 139;
    if (i < 3) count = left[sizes[i]!]!;
    if (j < 3) count = right[sizes[j]!]!;
    if (i < 3 && j < 3) {
      count = matrix[i]![j]!;
      let fill = "#edf1f3";
      if (i < j) fill = "#f7dfd7";
      if (i > j) fill = "#ceeae5";
      svg.push(
        '<rect x="' +
          (x - 74) +
          '" y="' +
          (y - 32) +
          '" width="148" height="51" rx="4" fill="' +
          fill +
          '"/>',
      );
    }
    svg.push(
      '<text text-anchor="middle" font-weight="bold" font-size="20" x="' +
        x +
        '" y="' +
        y +
        '">' +
        count +
        "</text>",
    );
  }
}
assert.equal(total(matrix.flat()), 139);
svg.push(
  '<text x="24" y="343" font-size="16">From GLiNER to Nym</text>',
  '<rect x="289" y="330" width="16" height="16" fill="#ceeae5"/><text x="315" y="343" font-size="16">More coverage</text>',
  '<rect x="471" y="330" width="16" height="16" fill="#edf1f3"/><text x="497" y="343" font-size="16">Same class</text>',
  '<rect x="640" y="330" width="16" height="16" fill="#f7dfd7"/><text x="666" y="343" font-size="16">Less coverage</text>',
  "</g></svg>",
  "",
);
const path = "docs/research/drafts/paired-coverage.svg";
if (process.argv[2] === "--write") writeFileSync(path, svg.join("\n"), { flag: "wx" });
else assert.equal(readFileSync(path, "utf8"), svg.join("\n"));
