/// <reference types="node" />
import { readFileSync } from "node:fs";
import { digest } from "../climb/score.ts";
import { coverageDelta } from "./coverage-delta.ts";
import { desktopCases, type DesktopOutcome } from "./desktop-choice.ts";
import { readDesktopPass } from "./desktop-report.ts";
import { stageReport, type Pair } from "./paired-stages.ts";
import { comparePanel, groupsFor } from "./transfer-report.ts";

interface Edit {
  i: number;
  index: number;
  incident: string;
  proposals: string;
  strict: boolean;
  kind: "partial" | "covered" | "disjoint" | "exact";
}

const flags = [
  "atRisk",
  "changed",
  "targetFull",
  "targetLoss",
  "otherLoss",
  "otherLetter",
  "remoteLoss",
  "remoteLetter",
  "lostLetter",
  "exposed",
  "gained",
  "lost",
  "damaged",
  "newUnsafe",
  "nowSafe",
  "aloneOther",
] as const;
const units = ["lostUnits", "gainedUnits", "damagedUnits"] as const;
type Flag = (typeof flags)[number];

// The replay writes only identifiers, digests, booleans and nonnegative integers.
export const summarizeEdits = (model: string, plan: Edit[], csv: string) => {
  const [header, ...lines] = csv.trim().split("\n");
  const fields = header!.split(",");
  if (new Set(fields).size !== fields.length) throw Error("Duplicate column");
  const edits = plan.filter((p) => p.kind !== "exact");
  if (new Set(plan.map((p) => p.i + "/" + p.index)).size !== plan.length)
    throw Error("Duplicate target");
  if (lines.length !== edits.length) throw Error("Incomplete edits");
  const effects = edits.map((edit, index) => {
    const values = lines[index]!.split(",");
    const record = Object.fromEntries(fields.map((key, j) => [key, values[j]]));
    if (
      fields.length !== values.length ||
      !["partial", "disjoint", "covered"].includes(edit.kind) ||
      typeof edit.strict !== "boolean" ||
      Object.entries(edit).some(([k, v]) => String(v) !== record[k]) ||
      flags.some((k) => !["true", "false"].includes(record[k] ?? "")) ||
      units.some((k) => !/^\d+$/.test(record[k] ?? ""))
    )
      throw Error("Invalid edit " + index);
    const group = edit.kind === "partial" && edit.strict ? "strict" : edit.kind;
    return { group, incident: edit.incident, record };
  });
  return ["all", "strict", "partial", "disjoint", "covered"].map((group) => {
    const rows = effects.filter((e) => group === "all" || e.group === group);
    const incidents = (flag?: Flag) =>
      new Set(rows.filter((r) => !flag || r.record[flag] === "true").map((r) => r.incident)).size;
    return {
      model,
      group,
      edits: rows.length,
      incidents: incidents(),
      atRiskIncidents: incidents("atRisk"),
      otherLetterIncidents: incidents("otherLetter"),
      remoteLetterIncidents: incidents("remoteLetter"),
      aloneOtherIncidents: incidents("aloneOther"),
      ...Object.fromEntries(
        flags.map((k) => [k, rows.filter((r) => r.record[k] === "true").length]),
      ),
      ...Object.fromEntries(
        units.map((k) => [k, rows.reduce((sum, r) => sum + Number(r.record[k]), 0)]),
      ),
    };
  });
};

const mixed = (row: Pair["row"], record: DesktopOutcome) => {
  const ranges = record.ranges.map(([sourceStart, sourceEnd]) => ({ sourceStart, sourceEnd }));
  return row.gold.length > 0 && coverageDelta(row, [], ranges).visibleDamaged > 0;
};

export const flows = ({ g, n }: Pick<Pair, "g" | "n">) => {
  const lost = (marks: Pair["g"]) =>
    marks.filter((m) => m.adapter !== "whole" && m.final === "whole").length;
  const gained = (marks: Pair["g"]) =>
    marks.filter((m) => m.adapter === "whole" && m.final !== "whole").length;
  return { gLost: lost(g), gGained: gained(g), nLost: lost(n), nGained: gained(n) };
};

const read = (file: string) => readFileSync(file, "utf8");

const table = (rows: object[]) =>
  [Object.keys(rows[0]!).join(","), ...rows.map((row) => Object.values(row).join(","))].join("\n") +
  "\n";

const newlyPartial = (before: DesktopOutcome, after: DesktopOutcome) =>
  after.partialIndexes.filter((index) => !before.partialIndexes.includes(index)).length;

const summarizeFlows = (prefix: string, gliner: string, nym: string) => {
  const a = readDesktopPass(gliner),
    b = readDesktopPass(nym);
  if (a.suite !== "sealed" && a.suite !== "independent") throw Error("Unexpected panel");
  const rows = desktopCases(a.suite);
  const states: Pick<Pair, "g" | "n">[] = JSON.parse(read(prefix + "-states.json"));
  if (a.model !== "gliner" || b.model !== "nym-cache" || states.length !== rows.length)
    throw Error("Invalid pair");
  const pairs = rows.map((row, i) => ({ row, g: states[i]!.g, n: states[i]!.n }));
  if (
    table(stageReport(pairs)) !== read(prefix + "-stages.csv") ||
    table(comparePanel(rows, a, b)) !== read(prefix + "-desktop.csv")
  )
    throw Error("Mismatched replay summary");
  const changes = rows.map((row, i) => {
    const state = states[i]!;
    if (state.g.length !== row.gold.length || state.n.length !== row.gold.length)
      throw Error("Unpaired mentions");
    const left = a.records[i]!,
      right = b.records[i]!;
    const before = mixed(row, left),
      after = mixed(row, right);
    return {
      ...flows(state),
      newPartial: newlyPartial(left, right),
      clearedPartial: newlyPartial(right, left),
      newMixed: Number(!before && after),
      clearedMixed: Number(before && !after),
    };
  });
  return Array.from(groupsFor(rows), ([group, indices]) => {
    const totals = {
      gLost: 0,
      gGained: 0,
      nLost: 0,
      nGained: 0,
      newPartial: 0,
      clearedPartial: 0,
      newMixed: 0,
      clearedMixed: 0,
    };
    for (const i of indices) {
      for (const k of Object.keys(totals) as (keyof typeof totals)[]) totals[k] += changes[i]![k];
    }
    return { group, ...totals };
  });
};

const additions = (prefix: string, model: string) => {
  const base = prefix + "-" + model;
  const plan: Edit[] = JSON.parse(read(base + "-plan.json"));
  console.error(model, plan.length, digest(plan));
  return summarizeEdits(model, plan, read(base + "-effects.csv"));
};

if (import.meta.main) {
  const [prefix, gliner, nym] = process.argv.slice(2);
  if (!prefix || Boolean(gliner) !== Boolean(nym))
    throw Error("Expected replay prefix and optionally both passes");
  const rows =
    gliner && nym
      ? summarizeFlows(prefix, gliner, nym)
      : ["gliner", "nym"].flatMap((model) => additions(prefix, model));
  process.stdout.write(table(rows));
}
