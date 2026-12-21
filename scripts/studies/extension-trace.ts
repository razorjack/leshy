/// <reference types="node" />
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { resolveConfig } from "../../src/core/config.ts";
import { detect } from "../../src/core/engine.ts";
import { unstyled } from "../../src/core/detect/terminal.ts";
import { isKnownPerson } from "../../src/core/detect/names.ts";
import { digest } from "../climb/score.ts";
import { restore, type Prediction } from "../climb/evaluate.ts";
import { extendKnown } from "./boundary-policy.ts";
import { extensionCases } from "./extension-cases.ts";
import { boundaryRenderer } from "./boundary-screen.ts";
import { reading } from "./extension-measures.ts";

const directory = process.argv[2];
assert(directory);
const render = await boundaryRenderer();
const config = resolveConfig();
const counts = () => ({
  partial: 0,
  styled: 0,
  exactPerson: 0,
  overlap: 0,
  contained: 0,
  semantic: 0,
  score: 0,
  recognized: 0,
  expanded: 0,
});
const details = process.argv[3] === "--expanded";
if (details) console.log("panel,id,start,end,score");
else console.log("panel,role," + Object.keys(counts()).join(","));
for (const author of ["incidents", "clients"]) {
  const rows = extensionCases(author);
  const byId = new Map(rows.map((r) => [r.id, r]));
  const captures: string[] = readFileSync(join(directory, author + ".jsonl"), "utf8")
    .trim()
    .split("\n");
  assert.equal(captures.length, rows.length);
  const totals = { positive: counts(), control: counts() };
  for (const [i, row] of rows.entries()) {
    const entry = JSON.parse(captures[i]!) as {
      input: string;
      original: Prediction[];
      aligned: Prediction[];
    };
    const input = row.input;
    assert.equal(entry.input, digest(input));
    const aligned = restore(input, entry.aligned);
    const old = await detect(input, {
      config,
      semantic: async () => restore(input, entry.original),
    });
    const next = extendKnown(input, old, aligned);
    const result = await render(input, old);
    const positive = byId.get(row.id.replace("/control/", "/positive/"))!;
    const t = row.gold.length ? totals.positive : totals.control;
    let cursor = 0;
    // A control's displayed label is a diagnostic target only. Its gold
    // annotation remains empty for all acceptance metrics.
    for (const gold of positive.gold) {
      const text = positive.input.slice(gold.start, gold.end);
      const start = input.indexOf(text, cursor);
      assert(start >= 0);
      const end = start + text.length;
      cursor = end;
      if (!reading(input, { start, end, type: "person" }, result).partial) continue;
      t.partial++;
      if (unstyled(input) === input) continue;
      t.styled++;
      const proposal = aligned.find(
        (s) => s.start === start && s.end === end && s.type === "person",
      );
      if (!proposal) continue;
      t.exactPerson++;
      const hits = old.filter((s) => s.start < end && s.end > start);
      if (!hits.length) continue;
      t.overlap++;
      if (!hits.some((s) => s.start >= start && s.end <= end)) continue;
      t.contained++;
      const candidates = hits.filter(
        (s) =>
          s.start >= start &&
          s.end <= end &&
          s.source === "semantic" &&
          s.type === "person" &&
          !s.name &&
          !s.validated,
      );
      if (!candidates.length) continue;
      t.semantic++;
      if (!candidates.some((h) => h.score === proposal.score)) continue;
      t.score++;
      if (!isKnownPerson(unstyled(text))) continue;
      t.recognized++;
      if (!next.includes(proposal)) continue;
      t.expanded++;
      if (details) console.log([author, row.id, start, end, proposal.score].join(","));
    }
  }
  if (details) continue;
  for (const [role, t] of Object.entries(totals))
    console.log([author, role, ...Object.values(t)].join(","));
}
