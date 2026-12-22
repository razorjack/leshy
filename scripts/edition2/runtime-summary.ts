/// <reference types="node" />
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { debugCorpus } from "../benchmark/v1/debug.ts";
import { backends } from "../benchmark/v1/models.ts";
import { digest } from "../climb/score.ts";

type View = { ranges: string; targets: string[] };
interface Document {
  feeds: string;
  logits: string;
  scores: string;
  adapter: View;
  final: View;
  text: string;
  alarm: boolean;
}

const state = (mask: string) => {
  if (!mask.includes("0")) return "C";
  return mask.includes("1") ? "P" : "W";
};
const signature = (doc: Document) => doc.final.targets.map(state).sort().join("");
const rows = debugCorpus().filter((_, i) => i % 200 >= 20);
const [dir, file] = process.argv.slice(2);
assert(dir && file);
const summary = (model: string) => {
  const raw = JSON.parse(readFileSync(dir + "/" + model + ".json", "utf8"));
  assert.equal(raw.corpus, digest(rows));
  assert.equal(raw.id, model);
  assert.equal(raw.webVersion, "1.27.0");
  const native: Document[] = raw.native;
  const wasm: Document[] = raw.wasm;
  assert.equal(native.length, rows.length);
  assert.equal(wasm.length, rows.length);
  const documents = {
    logits: 0,
    scores: 0,
    proposals: 0,
    final: 0,
    text: 0,
    changedControlText: 0,
    newAlarms: 0,
    clearedAlarms: 0,
    sameTotalsText: 0,
    unchangedMasksText: 0,
    unchangedRangesText: 0,
  };
  const mentions = {
    both: 0,
    adapterOnly: 0,
    finalOnly: 0,
    neither: 0,
    lost: 0,
    gained: 0,
    partialShift: 0,
  };
  const states = { CC: 0, CP: 0, CW: 0, PC: 0, PP: 0, PW: 0, WC: 0, WP: 0, WW: 0 };
  for (const [i, row] of rows.entries()) {
    const a = native[i]!,
      b = wasm[i]!;
    assert.equal(a.feeds, b.feeds);
    const changed = a.text !== b.text;
    const clean = !row.gold.length;
    documents.logits += Number(a.logits !== b.logits);
    documents.scores += Number(a.scores !== b.scores);
    documents.proposals += Number(a.adapter.ranges !== b.adapter.ranges);
    documents.final += Number(a.final.ranges !== b.final.ranges);
    documents.text += Number(changed);
    documents.changedControlText += Number(changed && clean);
    documents.newAlarms += Number(!a.alarm && b.alarm);
    documents.clearedAlarms += Number(a.alarm && !b.alarm);
    documents.sameTotalsText += Number(changed && !clean && signature(a) === signature(b));
    documents.unchangedRangesText += Number(changed && a.final.ranges === b.final.ranges);
    let same = true;
    for (const [j, gold] of row.gold.entries()) {
      const x = a.final.targets[j]!,
        y = b.final.targets[j]!;
      const p = a.adapter.targets[j]!,
        q = b.adapter.targets[j]!;
      for (const mask of [x, y, p, q]) assert.equal(mask.length, gold.end - gold.start);
      const key = `${state(x)}${state(y)}` as const;
      states[key]++;
      if (x !== y) {
        same = false;
        if (p === q) mentions.finalOnly++;
        else mentions.both++;
        if (key === "PP") mentions.partialShift++;
      } else if (p !== q) mentions.adapterOnly++;
      else mentions.neither++;
      for (let k = 0; k < x.length; k++) {
        if (x[k] === y[k]) continue;
        if (x[k] === "1") mentions.lost++;
        else mentions.gained++;
      }
    }
    documents.unchangedMasksText += Number(changed && !clean && same);
  }
  assert.equal(
    Object.values(states).reduce((a, b) => a + b),
    729,
  );
  return { model, floor: raw.floor, ...documents, ...mentions, ...states, digest: digest(raw) };
};
const entries = Object.keys(backends)
  .filter((name) => name !== "privacy")
  .map(summary);
const lines = [
  Object.keys(entries[0]!).join(","),
  ...entries.map((r) => Object.values(r).join(",")),
];
writeFileSync(file, lines.join("\n") + "\n", { flag: "wx" });
