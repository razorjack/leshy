import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { unstyled } from "../../../src/core/detect/terminal.ts";
import { digest } from "../../climb/score.ts";
import { inputs } from "../../edition2/application.ts";
import { readPanel } from "../../edition2/panel/input.ts";
import type { BudgetPredictions } from "../budget-capture.ts";
import { resolveBudget, save } from "../budget-replay.ts";
import { expand, panel, inside, type Range } from "./incidents.ts";

const [file, out] = process.argv.slice(2);
assert(file && out);
const tokens = (text: string): string[] =>
  text
    .normalize("NFC")
    .toLowerCase()
    .match(/[\p{L}\p{N}]+/gu) ?? [];
const compare = (input: string, source: Range, targets: Range[]) => {
  const value = (r: Range) => unstyled(input.slice(r.start, r.end));
  const line = (r: Range) => input.slice(0, r.start).split("\n").length;
  const term = value(source);
  const parts = term.split(" ");
  const words = tokens(term);
  const relations = targets.map((target) => {
    const name = value(target);
    const other = line(target) !== line(source);
    const exact = term === name;
    const compact = parts.length > 1 && parts.join("") === name;
    const last = parts.length > 1 && parts.at(-1) === name;
    const shared = tokens(name).filter((w) => words.includes(w));
    return { other, exact, compact, last, shared };
  });
  const shared = new Set(relations.flatMap((r) => r.shared));
  return {
    targets: targets.length,
    other: +relations.some((r) => r.other),
    exact: +relations.some((r) => r.exact),
    compact: +relations.some((r) => r.compact),
    last: +relations.some((r) => r.last),
    matchedElsewhere: +relations.some((r) => r.other && (r.exact || r.compact || r.last)),
    tokens: [...shared].join("|"),
    tokensElsewhere: +relations.some((r) => r.other && r.shared.length),
  };
};
const cases = panel().flatMap(expand);
const rows = [];
for (const [index, row] of cases.entries()) {
  if (row.role !== "technical") continue;
  const { input, local, remote, id, relation } = row;
  rows.push({
    sample: "collision",
    index,
    id,
    start: local.start,
    relation,
    ...compare(input, local, [remote]),
  });
}
const { incidents } = readPanel();
const docs = inputs().panel.flatMap(({ view, rows }) =>
  rows.map((r, i) => ({ ...r, id: view + "/" + i, view })),
);
const batch = JSON.parse(readFileSync(file, "utf8")) as {
  data: BudgetPredictions[];
  corpus: string;
  hash: string;
};
assert.equal(batch.corpus, digest(docs));
assert.equal(batch.hash, digest(batch.data));
for (const [index, row] of docs.entries()) {
  if (row.side === "clean") continue;
  const { input, marks } = row;
  const id = incidents[Math.floor((index % 192) / 2)]!.id;
  const labels = marks.filter((m) => m.role === "tech");
  const targets = marks.filter((m) => m.role !== "tech" && !m.ambiguous);
  const describe = (sample: string, r: Range) => ({
    sample,
    index,
    id,
    start: r.start,
    relation: "",
    ...compare(input, r, targets),
  });
  if (row.view === "plain") for (const mark of labels) rows.push(describe("original", mark));
  const { result } = await resolveBudget(row, "original", batch.data[index]!.original);
  const seen = new Set<string>();
  for (const { sourceStart: start, sourceEnd: end } of result.replacements) {
    const value = input.slice(start, end);
    if (seen.has(value) || !labels.some((m) => inside({ start, end }, m))) continue;
    seen.add(value);
    rows.push(describe("selected", { start, end }));
  }
}
save(out, "opportunities", rows);
