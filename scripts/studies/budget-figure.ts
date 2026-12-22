/// <reference types="node" />
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";

const [header, ...lines] = readFileSync("docs/research/budgets/curve.csv", "utf8")
  .trim()
  .split("\n");
assert.equal(
  header,
  "track,floor,format,controls,alarms,newAlarms,cleared,covered,partial,whole,newWhole,recovered,changed",
);

const series = (track: string) => {
  const points = lines
    .map((line) => line.split(","))
    .filter((cells) => cells[0] === track && cells[2] === "all")
    .map((cells) => {
      const [, floor, , controls, alarms, , , covered, partial, whole] = cells.map(Number);
      assert.equal(controls, 576);
      assert.equal(covered! + partial! + whole!, 1392);
      assert.ok(alarms! >= 0 && alarms! <= 300 && whole! >= 0 && whole! <= 1300);
      return { floor: floor!, alarms: alarms!, whole: whole! };
    });
  assert.equal(new Set(points.map((point) => point.floor)).size, 25);
  return points;
};
const gliner = series("aligned");
const nym = series("nym");
const matched = gliner.find((point) => point.floor === 0.85)!;
const baseline = nym.find((point) => point.floor === 0)!;
assert.deepEqual(
  [matched.alarms, baseline.alarms, matched.whole, baseline.whole],
  [16, 16, 591, 145],
);

const teal = "#006b60";
const clay = "#8d3e2d";
const circle = (x: number, y: number) => `<circle cx="${x}" cy="${y}" r="4.3" fill="${teal}"/>`;
const diamond = (x: number, y: number) =>
  `<path d="M${x} ${y}m0 -5.3 5.3 5.3 -5.3 5.3 -5.3 -5.3Z" fill="${clay}"/>`;
const svg = [
  '<svg xmlns="http://www.w3.org/2000/svg" width="876" height="458" viewBox="0 0 876 458" role="img" aria-labelledby="title description">',
  '<title id="title">Whole misses and false alarms at 25 fixed cutoffs per system</title>',
  '<desc id="description">On the pooled development data, aligned GLiNER at 0.85 and Nym at defaults each altered 16 of 576 controls. GLiNER missed 591 of 1,392 mentions entirely and Nym missed 145. The right panel shows the same points up to 30 alarms.</desc>',
  '<rect width="876" height="458" fill="white"/>',
  '<g font-family="Helvetica, Arial, sans-serif" font-size="17" fill="#16293a">',
  '<text x="24" y="34" font-weight="bold">Whole misses out of 1,392 mentions</text>',
  circle(490, 28),
  '<text x="504" y="34">Aligned GLiNER</text>',
  diamond(710, 28),
  '<text x="724" y="34">Nym Small</text>',
  '<path d="M24 54H852" stroke="#b8c6ce"/>',
];
const width = 342;
const y = (count: number) => Math.round((383 - count * 0.21) * 10) / 10;
const panel = (left: number, max: number, title: string) => {
  const x = (count: number) => Math.round((left + (width * count) / max) * 10) / 10;
  svg.push(`<text x="${left}" y="87" font-weight="bold">${title}</text>`);
  for (const tick of [0, 300, 600, 900, 1200]) {
    svg.push(
      `<path d="M${left} ${y(tick)}h${width}" stroke="#cdd8dd"/>`,
      `<text x="${left - 12}" y="${y(tick) + 6}" text-anchor="end" fill="#476071">${tick.toLocaleString("en-US")}</text>`,
    );
  }
  for (let i = 0; i <= 6; i++) {
    const tick = (i * max) / 6;
    svg.push(`<text x="${x(tick)}" y="409" text-anchor="middle" fill="#476071">${tick}</text>`);
  }
  if (max === 30) {
    const at = x(matched.alarms);
    svg.push(
      `<path d="M${at} 140V383" stroke="#667b88" stroke-dasharray="4 4"/>`,
      `<text x="${at}" y="127" text-anchor="middle">16 alarms</text>`,
    );
    for (const [point, color] of [
      [matched, teal],
      [baseline, clay],
    ] as const) {
      svg.push(
        `<text x="${at + 13}" y="${y(point.whole) + 6}" fill="${color}" font-weight="bold">${point.whole} misses</text>`,
      );
    }
  }
  for (const [points, marker] of [
    [gliner, circle],
    [nym, diamond],
  ] as const) {
    for (const point of points) {
      if (point.alarms <= max) svg.push(marker(x(point.alarms), y(point.whole)));
    }
  }
};
panel(76, 300, "All tested cutoffs");
panel(506, 30, "Up to 30 alarms");
svg.push(
  '<text x="438" y="441" text-anchor="middle" font-weight="bold">Clean controls changed out of 576</text>',
  "</g></svg>",
  "",
);
const path = "docs/research/drafts/alarm-tradeoff.svg";
if (process.argv[2] === "--write") writeFileSync(path, svg.join("\n"), { flag: "wx" });
else assert.equal(readFileSync(path, "utf8"), svg.join("\n"));
