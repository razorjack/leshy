/// <reference types="node" />
import userConfig from "../../leshy.config.ts";
import { desktopNym } from "./nym-config.ts";
import { nymSmall } from "../climb/predict.ts";
import { verifyWeights } from "../climb/identity.ts";
import type { Case } from "../climb/data.ts";
import { predict, type Prediction } from "../climb/evaluate.ts";
import { digest } from "../climb/score.ts";
import { additionEffect, exactPrediction, relation } from "./addition-score.ts";
import { observe, replayRuntime } from "./semantic-replay.ts";

const contexts = [
  ["Assigned to ", "\nwaiting for ", ""],
  ["reviewers: ", "\nqueue=( ", " )"],
  ["[12:15] ", "\n[12:16] ", ""],
  ["", "\n", ""],
];
const handleContexts = [
  ["Reviewers: ", '\n    at handler.send("', '")'],
  ["Reviewers: ", "\nDEBUG relay=west to=(", ")"],
  ["Reviewers: ", "\ncache/users/", "/state"],
  ["Reviewers: ", "\nqueued job: sync --as ", ""],
];
const freshContexts = [
  ["Pair on call: ", '\n    at notifyReviewer("', '")'],
  ["Pair on call: ", "\n[delivery] recipient=(", ") retries=2"],
  ["Peer review by ", "\n/opt/reviewers/", "/activity.csv"],
  ["Peer review by ", '\n{ "assignee": "', '", "retry": true }'],
];
const separators = [" / ", ", ", " | ", "\n"];
const names = [
  "Stone",
  "Rivers",
  "Baird",
  "Moreno",
  "Grant",
  "Frost",
  "Weber",
  "Chen",
  "Bell",
  "Carver",
  "Walsh",
  "Reyes",
];

export const adjacentCases = (panel = "names") => {
  const settings = new Map([
    [
      "names",
      { layouts: contexts, targets: names, firstNames: ["Judith Nyland", "Alix", "Rowan", "Cy"] },
    ],
    [
      "handles",
      { layouts: handleContexts, targets: names, firstNames: ["ops", "root", "van", "j.s."] },
    ],
    [
      "fresh",
      {
        layouts: freshContexts,
        targets: [
          "Lowe",
          "Schmidt",
          "Santos",
          "Grey",
          "Vega",
          "West",
          "Hill",
          "Fisher",
          "Keller",
          "Price",
          "Marsh",
          "Shah",
        ],
        firstNames: ["a.k.", "JD", "ari", "el"],
      },
    ],
  ]).get(panel);
  if (!settings) throw Error("Unknown adjacency panel");
  const { layouts, targets, firstNames } = settings;
  const rows: Case[] = [];
  for (const [layout, parts] of layouts.entries()) {
    const [prefix, gap, suffix] = parts as [string, string, string];
    for (const [sep, separator] of separators.entries()) {
      for (const first of firstNames)
        for (const last of targets) {
          const input = prefix + first + separator + last + gap + last + suffix;
          const mark = (start: number, value: string) => ({
            start,
            end: start + value.length,
            type: "person",
          });
          rows.push({
            input,
            format: String(sep),
            id: [layout, sep, first, last].join("/"),
            gold: [
              mark(prefix.length, first),
              mark(input.indexOf(last), last),
              mark(input.lastIndexOf(last), last),
            ],
          });
        }
    }
  }
  return rows;
};

export const addFirst = async (
  row: Case,
  entries: Prediction[],
  config?: Parameters<typeof observe>[2],
) => {
  const target = row.gold[0]!,
    other = row.gold[2]!;
  const added = exactPrediction(target)!;
  const before = await observe(row, entries, config);
  const after = await observe(row, [...entries, added], config);
  const effect = additionEffect(row, 0, before, after);
  const mask = (result: typeof before) =>
    Array.from({ length: other.end - other.start }, (_, i) =>
      result.spans.some(
        (span) => span.sourceStart <= other.start + i && span.sourceEnd > other.start + i,
      ),
    );
  const protectedBefore = mask(before),
    next = mask(after);
  const loss = protectedBefore.some((value, i) => value && !next[i]);
  if (loss) {
    const undo = await observe(row, entries, config);
    const check = await observe(row, [...entries, added], config);
    if (undo.output !== before.output || check.output !== after.output)
      throw Error("Unstable intervention");
  }
  return {
    loss,
    opportunity: protectedBefore.some(Boolean),
    full: protectedBefore.every(Boolean) && !next.some(Boolean),
    effect,
  };
};

const totals = () => ({
  rows: 0,
  exact: 0,
  partial: 0,
  covered: 0,
  disjoint: 0,
  atRisk: 0,
  lost: 0,
  toWhole: 0,
  anyRelationLoss: 0,
});
if (import.meta.main) {
  const backend = process.argv[2]!;
  const nym = desktopNym(userConfig);
  const loadNative = async () => {
    await verifyWeights("nym-small");
    const infer = await nymSmall(1);
    return {
      infer: async (input: string) => nym.select(input, await infer(input)),
      release: undefined,
    };
  };
  const runtime =
    backend === "injected"
      ? undefined
      : await (backend === "nym-native" ? loadNative() : replayRuntime(backend));
  const groups = separators.map(totals),
    predictions = [],
    witnesses = [];
  const rows = adjacentCases(process.argv[3]);
  try {
    for (const row of rows) {
      const group = groups[Number(row.format)]!;
      const entries = runtime
        ? await predict(row.input, runtime.infer)
        : [exactPrediction(row.gold[1]!)!];
      if (!entries) throw Error("Missing inference");
      predictions.push(entries);
      const kind = relation(row.gold[0]!, entries);
      group.rows++;
      group[kind]++;
      if (kind === "exact") continue;
      const result = await addFirst(
        row,
        entries,
        backend === "nym-native" ? nym.config : undefined,
      );
      group.anyRelationLoss += Number(result.loss);
      if (kind !== "disjoint") continue;
      group.atRisk += Number(result.opportunity);
      group.lost += Number(result.loss);
      group.toWhole += Number(result.full);
      if (result.loss) witnesses.push({ id: row.id, entries });
    }
  } finally {
    await runtime?.release?.();
  }
  console.log(
    JSON.stringify({
      backend,
      groups,
      corpus: digest(rows),
      predictions: digest(predictions),
      witnesses,
    }),
  );
}
