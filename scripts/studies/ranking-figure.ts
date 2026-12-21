/// <reference types="node" />
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";

const source = readFileSync("docs/research/coordinates/sealed-roles.csv", "utf8");
const [header, ...lines] = source.trim().split("\n");
const columns = header!.split(",");
const rows = lines
  .map((line) => {
    const cells = line.split(",");
    return Object.fromEntries(columns.map((key, i) => [key, cells[i]!]));
  })
  .filter((r) => r.format === "block" && r.role === "all");
assert.equal(rows.length, 3);
const palette = ["#006b60", "#e1bb69", "#8d3e2d"];
const labels = ["Full", "Partial", "Whole"];
const x = (i: number) => 686 + 76 * i;
const svg = [
  '<svg xmlns="http://www.w3.org/2000/svg" width="876" height="418" viewBox="0 0 876 418" role="img" aria-labelledby="title desc">',
  '<title id="title">Coverage before and after the resolver on terminal-styled blocks</title>',
  '<desc id="desc">The original GLiNER adapter mostly found fragments. Reusing the same scores with the corrected word lookup recovered most entire names. Counts are shown for each stage.</desc>',
  '<rect width="876" height="418" fill="white"/>',
  '<g font-family="Helvetica, Arial, sans-serif" font-size="16" fill="#16293a">',
  '<text x="22" y="31" font-size="18" font-weight="bold">Replication · 447 mentions per row</text>',
  ...labels.map(
    (label, i) =>
      '<rect x="' +
      (x(i) - 48) +
      '" y="19" width="12" height="12" fill="' +
      palette[i] +
      '"/><text x="' +
      (x(i) - 30) +
      '" y="31">' +
      label +
      "</text>",
  ),
  '<path d="M22 51H854 M22 171H854 M22 291H854" stroke="#cdd7dc"/>',
];
const groups = [
  "GLiNER X-Small · original lookup",
  "GLiNER X-Small · corrected lookup",
  "Nym Small · trial 147",
];
for (const [i, arm] of ["original", "aligned", "nym"].entries()) {
  const row = rows.find((r) => r.arm === arm)!;
  const y = 76 + i * 120;
  const n = Number(row.marks);
  assert.equal(n, 447);
  svg.push('<text x="22" y="' + y + '" font-weight="bold">' + groups[i] + "</text>");
  for (const [j, label] of ["Adapter", "Final"].entries()) {
    const top = y + 14 + j * 34;
    const partial = Number(j ? row.partial : row.adapterPartial);
    const whole = Number(j ? row.whole : row.adapterWhole);
    const counts: number[] = [n - partial - whole, partial, whole];
    if (j) assert.equal(counts[0], Number(row.covered));
    svg.push('<text x="22" y="' + (top + 16) + '">' + label + "</text>");
    let left = 102;
    for (const [index, count] of counts.entries()) {
      const width = (count * 510) / n;
      svg.push(
        '<rect x="' +
          left.toFixed(2) +
          '" y="' +
          top +
          '" width="' +
          width.toFixed(2) +
          '" height="21" fill="' +
          palette[index] +
          '"/>',
      );
      svg.push(
        '<text text-anchor="end" x="' + x(index) + '" y="' + (top + 16) + '">' + count + "</text>",
      );
      left += width;
    }
  }
}
svg.push("</g></svg>", "");
const file = "docs/research/drafts/lookup-coverage.svg";
if (process.argv[2] === "--write") writeFileSync(file, svg.join("\n"), { flag: "wx" });
else assert.equal(readFileSync(file, "utf8"), svg.join("\n"));
