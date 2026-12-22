/// <reference types="node" />
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { detect } from "../../src/core/engine.ts";
import { resolveConfig } from "../../src/core/config.ts";
import { examples } from "./ownership-panel.ts";
import { resolveBudget, save } from "./budget-replay.ts";
import { desktopNym } from "./nym-config.ts";
import type { BudgetPredictions } from "./budget-capture.ts";
import { digest } from "../climb/score.ts";
import { verifyEdits } from "../edition2/application.ts";

const [file, dir] = process.argv.slice(2);
assert(file && dir);
const batch = JSON.parse(readFileSync(file, "utf8")) as {
  corpus: string;
  data: BudgetPredictions[];
  hash: string;
};
const rows = examples();
assert.equal(digest(rows), batch.corpus);
assert.equal(rows.length, batch.data.length);
assert.equal(digest(batch.data), batch.hash);
type Row = (typeof rows)[number];
const config = { original: resolveConfig(), nym: desktopNym({}).config };
const inspect = async (
  row: Row,
  track: keyof typeof config,
  entries: BudgetPredictions["original"],
) => {
  const { input, start, end, declaration, full } = row;
  const { result, selected } = await resolveBudget(row, track, entries);
  verifyEdits(input, result);
  const spans = await detect(input, {
    config: config[track],
    semantic: async () => structuredClone(selected),
  });
  assert.deepEqual(
    spans.map((s) => [s.start, s.end, s.type]),
    result.replacements.map((s) => [s.sourceStart, s.sourceEnd, s.type]),
  );
  const ref = spans.find((s) => s.start === start && s.end === end);
  const owner = ref?.type === "person" && ref.name?.of === full && ref.name.part === "last";
  const exact = (from: number, to: number) =>
    result.replacements.find((s) => s.sourceStart === from && s.sourceEnd === to)?.fake;
  const fake = exact(declaration, declaration + full.length);
  const reference = exact(start, end);
  const agree = Boolean(fake && reference && fake.split(/\s+/u).at(-1) === reference);
  const bits = new Uint8Array(input.length);
  for (const s of spans) bits.fill(1, s.start, s.end);
  const covered =
    !bits.slice(start, end).includes(0) &&
    !bits.slice(declaration, declaration + full.length).includes(0);
  return {
    proposal: entries.some((s) => s.start < end && s.end > start),
    chosen: selected.some((s) => s.start < end && s.end > start),
    owner,
    agree,
    covered,
    missing: !bits.slice(start, end).includes(1),
    declared: !bits.slice(declaration, declaration + full.length).includes(0),
    exact: Boolean(fake && reference),
    type: ref?.type ?? "inexact",
    source: ref?.source ?? "none",
    bits,
    hash: digest(result),
  };
};
const totals = new Map<string, Record<string, number>>();
const counts = [];
const stages = new Map<string, number>();
const paired = new Map<string, number>();
const gliner: Awaited<ReturnType<typeof inspect>>[] = [];
type Observation = Awaited<ReturnType<typeof inspect>>;
const state = (r: Observation) => (r.missing ? "W" : r.covered ? "C" : "P");
const recordKey = (map: Map<string, number>, key: string) => map.set(key, (map.get(key) ?? 0) + 1);
for (const track of ["original", "nym"] as const) {
  for (const [i, row] of rows.entries()) {
    const entries = batch.data[i]![track];
    const retained = entries.filter((s) => s.start >= row.end || s.end <= row.start);
    const a = await inspect(row, track, entries);
    const role = row.linked ? "linked" : "distinct";
    recordKey(stages, [track, role, row.layout, +a.proposal, +a.chosen, state(a)].join(","));
    if (track === "original") gliner.push(a);
    else
      recordKey(
        paired,
        [role, row.layout, state(gliner[i]!), state(a), +gliner[i]!.owner, +a.owner].join(","),
      );
    const b = retained.length === entries.length ? a : await inspect(row, track, retained);
    assert.deepEqual(await inspect(row, track, entries), a);
    const lost = a.bits.some(
      (v, k) =>
        v === 1 &&
        b.bits[k] === 0 &&
        ((k >= row.start && k < row.end) ||
          (k >= row.declaration && k < row.declaration + row.full.length)),
    );
    const measures = {
      documents: 1,
      bothFull: +a.covered,
      missing: +a.missing,
      declared: +a.declared,
      exact: +a.exact,
      person: +(a.type === "person"),
      owner: +a.owner,
      agree: +a.agree,
      ownerMismatch: +(a.owner && !a.agree),
      unlinkedAgreement: +(!a.owner && a.agree),
      removed: +(entries.length !== retained.length),
      afterFull: +b.covered,
      afterMissing: +b.missing,
      afterLink: +b.owner,
      afterAgree: +b.agree,
      gainedLink: +(!a.owner && b.owner),
      lostLink: +(a.owner && !b.owner),
      lost: +lost,
    };
    const key = [track, row.linked ? "linked" : "distinct", row.layout, a.type, a.source].join(",");
    const record = totals.get(key) ?? {};
    for (const [name, value] of Object.entries(measures))
      record[name] = (record[name] ?? 0) + value;
    totals.set(key, record);
    counts.push([a.hash, b.hash]);
  }
}
console.log(batch.corpus, batch.hash, digest(counts));
save(
  dir,
  "stages",
  [...stages].map(([key, n]) => {
    const [track, role, layout, proposal, chosen, final] = key.split(",");
    return { track, role, layout, proposal, chosen, final, n };
  }),
);
save(
  dir,
  "paired",
  [...paired].map(([key, n]) => {
    const [role, layout, gliner, nym, glinerLink, nymLink] = key.split(",");
    return { role, layout, gliner, nym, glinerLink, nymLink, n };
  }),
);
save(
  dir,
  "owners",
  [...totals].map(([key, v]) => {
    const [track, role, layout, type, source] = key.split(",");
    return { track, role, layout, type, source, ...v };
  }),
);
