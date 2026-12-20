/// <reference types="node" />
import { readFileSync } from "node:fs";
import { review, reviewCutoff, type suggestion } from "./soft-evidence.ts";
import { desktopCases } from "./desktop-choice.ts";
import { digest } from "../climb/score.ts";

const suites = ["independent", "incidents", "variable", "printed", "edits"];
const paths = process.argv.slice(2);
if (paths.length !== suites.length)
  throw Error("Supply independent, incident, variable, printed and edit observations");
const panels = suites.map((suite, index) => {
  const points = JSON.parse(readFileSync(paths[index]!, "utf8")) as ReturnType<typeof suggestion>[];
  const rows = desktopCases(suite);
  if (
    points.length !== rows.length ||
    points.some((p, i) => p.id !== digest(rows[i]!.id) || !Number.isFinite(p.highest))
  )
    throw Error("Unexpected panel " + suite);
  return { suite, points };
});

// The two edit cutoffs use known failures to illustrate the cost of
// catching that one name. Neither is an out-of-sample estimate.
const edits = panels.at(-1)!.points.filter((p) => p.missed);
if (
  !edits.length ||
  edits.some((p) => !p.located) ||
  new Set(edits.map((p) => p.incident)).size !== 1
)
  throw Error("Expected one consistently located missed identity");
const scores = edits.map((p) => p.highest);
const thresholds = {
  original: reviewCutoff,
  firstEditHit: Math.max(...scores),
  everyEditHit: Math.min(...scores),
  onePerDocument: 0,
};
let header = true;
for (const { suite, points } of panels) {
  for (const [condition, cutoff] of Object.entries(thresholds)) {
    const [counts] = review(points, cutoff);
    const row = { suite, condition, cutoff, ...counts };
    if (header) console.log(Object.keys(row).join(","));
    header = false;
    console.log(Object.values(row).join(","));
  }
}
