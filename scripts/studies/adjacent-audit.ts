/// <reference types="node" />
import { readFileSync } from "node:fs";
import userConfig from "../../leshy.config.ts";
import { resolveConfig } from "../../src/core/config.ts";
import { detect } from "../../src/core/engine.ts";
import type { Span } from "../../src/core/types.ts";
import { restore, type Prediction } from "../climb/evaluate.ts";
import { digest } from "../climb/score.ts";
import { addFirst, adjacentCases } from "./adjacent-additions.ts";
import { exactPrediction, relation } from "./addition-score.ts";
import { desktopNym } from "./nym-config.ts";
import { seedLab } from "./seed-factor.ts";

interface Saved {
  backend: string;
  corpus: string;
  predictions: string;
  groups: Record<string, number>[];
  witnesses: { id: string; entries: Prediction[] }[];
}

const lab = await seedLab(true);
const audit = async (file: string) => {
  const saved: Saved = JSON.parse(readFileSync(file, "utf8"));
  const panel = ["names", "handles", "fresh"].find(
    (p) => digest(adjacentCases(p)) === saved.corpus,
  );
  if (!panel) throw Error("Unknown panel");
  const rows = adjacentCases(panel);
  const config =
    saved.backend === "nym-native" ? desktopNym(userConfig).config : resolveConfig(userConfig);
  const groups = saved.groups.map(() => ({
    reproduced: 0,
    targetComplete: 0,
    netGain: 0,
    newlyUnsafe: 0,
    unsafeUnchanged: 0,
    surnames: new Set<string>(),
    survive: 0,
    baselineChanged: 0,
    noMergeLoss: 0,
    lowerLoss: 0,
    firstLoss: 0,
  }));
  for (const { id, entries } of saved.witnesses) {
    const row = rows.find((r) => r.id === id)!;
    const group = groups[Number(row.format)]!;
    const target = row.gold[0]!,
      last = row.gold[2]!;
    if (relation(target, entries) !== "disjoint") throw Error("Unexpected overlap");
    const extra = exactPrediction(target)!;
    const measure = async (list: Prediction[], engine = detect) => {
      const spans = await engine(row.input, {
        config,
        semantic: async () => restore(row.input, list),
      });
      const covered = (i: number) => spans.some((s: Span) => s.start <= i && i < s.end);
      return Array.from({ length: last.end - last.start }, (_, i) => covered(i + last.start));
    };
    const mask = await measure(entries);
    const loss = (after: boolean[]) => mask.map((v, i) => v && !after[i]);
    const changed = loss(await measure([...entries, extra]));
    if (!changed.some(Boolean)) throw Error("Did not reproduce " + id);
    const { effect } = await addFirst(row, entries, config);
    group.reproduced++;
    group.targetComplete += Number(effect.targetFull);
    group.netGain += Number(effect.gainedUnits > effect.lostUnits);
    group.newlyUnsafe += Number(effect.newUnsafe);
    group.unsafeUnchanged += Number(!effect.newUnsafe && !effect.nowSafe);
    group.surnames.add(row.input.slice(last.start, last.end));
    const baseline = await measure(entries, lab.detect);
    const alternate = await measure([...entries, extra], lab.detect);
    group.baselineChanged += Number(digest(mask) !== digest(baseline));
    group.noMergeLoss += Number(baseline.some((v, i) => v && !alternate[i]));
    group.survive += Number(changed.some((v, i) => v && !alternate[i]));
    group.lowerLoss += Number(
      digest(changed) === digest(loss(await measure([...entries, { ...extra, score: 0.6 }]))),
    );
    group.firstLoss += Number(digest(changed) === digest(loss(await measure([extra, ...entries]))));
  }
  return groups.map((group, i) => {
    const raw = saved.groups[i]!;
    if (raw.lost !== group.reproduced) throw Error("Missing witnesses");
    return {
      panel,
      backend: saved.backend,
      separator: ["slash", "comma", "pipe", "newline"][i],
      ...raw,
      ...group,
      surnames: group.surnames.size,
      corpus: saved.corpus,
      predictions: saved.predictions,
    };
  });
};
let header = true;
for (const file of process.argv.slice(2)) {
  for (const row of await audit(file)) {
    if (header) console.log(Object.keys(row).join(","));
    header = false;
    console.log(Object.values(row).join(","));
  }
}
