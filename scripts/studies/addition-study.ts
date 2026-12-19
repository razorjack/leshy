/// <reference types="node" />
import type { Case } from "../climb/data.ts";
import { predict, type Prediction } from "../climb/evaluate.ts";
import { digest } from "../climb/score.ts";
import { development, validation } from "../race/corpus.ts";
import { additionEffect, exactPrediction, relation } from "./addition-score.ts";
import { businessCases } from "./business.ts";
import { canonicalCases } from "./canonical.ts";
import { contextProbes } from "./contexts.ts";
import { declarationCases } from "./declarations.ts";
import { diagnosticCases } from "./diagnostics.ts";
import { distanceCases } from "./distance.ts";
import { echoCases } from "./echoes.ts";
import { headingCases } from "./headings.ts";
import { qualifiedCases } from "./qualified.ts";
import { observe, replayRuntime } from "./semantic-replay.ts";
import { servicePairs } from "./service-pairs.ts";
import { terminalCases } from "./terminal.ts";
import { transferCases } from "./transfer.ts";

export const additionSuites: Record<string, () => Case[]> = {
  development,
  validation,
  transfer: transferCases,
  contexts: contextProbes,
  distance: distanceCases,
  echoes: () => echoCases("explore"),
  diagnostics: () => diagnosticCases("explore"),
  canonical: () => canonicalCases("explore"),
  terminal: () => terminalCases("explore"),
  "service-pairs": () => servicePairs("explore"),
  business: () => businessCases("explore"),
  declarations: () => declarationCases("explore"),
  qualified: () => qualifiedCases("explore"),
  headings: () => headingCases("explore"),
};

type Read = (input: string, index: number) => Promise<Prediction[] | null>;
type Result = Awaited<ReturnType<typeof observe>>;
type Loss = { row: Case; index: number; entries: Prediction[]; added: Prediction; before: Result };
const replication = async ({ row, index, entries, added, before }: Loss) => {
  const replay = await observe(row, entries);
  if (replay.output !== before.output) throw Error("Unstable baseline " + row.id);
  const first = await observe(row, [added, ...entries]);
  const lower = await observe(row, [...entries, { ...added, score: 0.6 }]);
  const rules = await observe(row, []);
  const alone = await observe(row, [added]);
  return {
    lossFirst: additionEffect(row, index, before, first).lost,
    lossLower: additionEffect(row, index, before, lower).lost,
    lossAlone: additionEffect(row, index, rules, alone).lost,
  };
};

const bucket = () => ({
  trials: 0,
  lossDocuments: 0,
  remoteDocuments: 0,
  changed: 0,
  targetFull: 0,
  targetLoss: 0,
  otherLoss: 0,
  otherLetter: 0,
  remoteLoss: 0,
  remoteLetter: 0,
  lostLetter: 0,
  exposed: 0,
  gained: 0,
  lost: 0,
  damaged: 0,
  lostUnits: 0,
  gainedUnits: 0,
  damagedUnits: 0,
  newUnsafe: 0,
  nowSafe: 0,
  lossFirst: 0,
  lossLower: 0,
  lossAlone: 0,
});
type Group = ReturnType<typeof bucket>;
const count = (group: Group, effect: ReturnType<typeof additionEffect>) => {
  group.trials++;
  for (const key of Object.keys(effect) as (keyof typeof effect)[])
    group[key] += Number(effect[key]);
};

export const additionStudy = async (rows: Case[], infer: Read) => {
  const predictions: string[] = [],
    outputs: string[] = [],
    interventions: string[] = [],
    losses: string[] = [];
  const groups = { disjoint: bucket(), partial: bucket(), covered: bucket() };
  let documents = 0,
    exact = 0,
    lossDocuments = 0,
    remoteDocuments = 0;
  for (const [number, row] of rows.entries()) {
    const entries = await infer(row.input, number);
    if (!entries) throw Error("Missing inference");
    predictions.push(digest(entries));
    const before = await observe(row, entries);
    outputs.push(before.output);
    if (row.fragments) continue;
    const affected = new Set<Group>(),
      remote = new Set<Group>();
    let eligible = false;
    for (const [index, mark] of row.gold.entries()) {
      const added = exactPrediction(mark);
      if (!added) continue;
      const overlap = relation(mark, entries);
      if (overlap === "exact") {
        exact++;
        continue;
      }
      eligible = true;
      const group = groups[overlap];
      const after = await observe(row, [...entries, added]);
      interventions.push(digest([number, index, after.output]));
      const effect = additionEffect(row, index, before, after);
      count(group, effect);
      if (!effect.lost) continue;
      affected.add(group);
      if (effect.remoteLetter) remote.add(group);
      const checks = await replication({ row, index, added, entries, before });
      group.lossFirst += Number(checks.lossFirst);
      group.lossLower += Number(checks.lossLower);
      group.lossAlone += Number(checks.lossAlone);
      losses.push(digest([number, index, effect, checks]));
    }
    documents += Number(eligible);
    lossDocuments += Number(affected.size > 0);
    remoteDocuments += Number(remote.size > 0);
    for (const group of affected) group.lossDocuments++;
    for (const group of remote) group.remoteDocuments++;
  }
  return {
    rows: rows.length,
    documents,
    exact,
    lossDocuments,
    remoteDocuments,
    groups,
    corpus: digest(rows),
    predictions: digest(predictions),
    outputs: digest(outputs),
    interventions: digest(interventions),
    losses: digest(losses),
  };
};

if (import.meta.main) {
  const [backend, suite, ...extra] = process.argv.slice(2);
  if (
    (backend !== "wasm" && backend !== "demo-wasm" && backend !== "rules") ||
    !suite ||
    !Object.hasOwn(additionSuites, suite) ||
    extra.length
  )
    throw Error("Expected rules, wasm or demo-wasm and a study suite");
  const runtime = backend === "rules" ? undefined : await replayRuntime(backend);
  try {
    const result = await additionStudy(additionSuites[suite]!(), async (input) =>
      runtime ? predict(input, runtime.infer) : [],
    );
    console.log(JSON.stringify({ backend, suite, ...result }, null, 2));
  } finally {
    await runtime?.release?.();
  }
}
