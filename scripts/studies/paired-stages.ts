import type { Case } from "../climb/data.ts";
import type { ScrubResult, Span } from "../../src/core/types.ts";
import { evidence } from "./transfer-trace.ts";

type State = ReturnType<typeof evidence>;
type Range = Pick<Span, "start" | "end">;
type Mark = Case["gold"][number];

// A whole miss by the source metric can still have punctuation replaced.
// Verify each identifying scalar in the copied portions of the export.
export const verifyCopy = (input: string, mark: Mark, result: ScrubResult) => {
  for (const match of input.slice(mark.start, mark.end).matchAll(/[\p{L}\p{N}]/gu)) {
    const source = mark.start + match.index;
    let offset = source;
    for (const span of result.replacements) {
      if (span.sourceEnd <= source) offset = span.end + source - span.sourceEnd;
      else if (span.sourceStart < source + match[0].length)
        throw Error("Source overlaps replacement");
    }
    if (!result.output.startsWith(match[0], offset)) throw Error("Missing copied character");
  }
};

export const stages = (row: Case, adapter: Range[], policy: Range[], result: ScrubResult) => {
  const ranges = result.replacements.map((span) => ({
    start: span.sourceStart,
    end: span.sourceEnd,
  }));
  return row.gold.map((mark) => {
    const final = evidence(row.input, mark, ranges);
    if (final === "whole") verifyCopy(row.input, mark, result);
    return {
      adapter: evidence(row.input, mark, adapter),
      policy: evidence(row.input, mark, policy),
      final,
    } as const;
  });
};

export interface Pair {
  row: Case;
  g: ReturnType<typeof stages>;
  n: ReturnType<typeof stages>;
}

export const transitions = (before: State[], after: State[]) => {
  if (before.length !== after.length) throw Error("Unpaired states");
  const matrix = { CC: 0, CP: 0, CW: 0, PC: 0, PP: 0, PW: 0, WC: 0, WP: 0, WW: 0 };
  const code = { covered: "C", partial: "P", whole: "W" } as const;
  for (const [j, state] of before.entries()) {
    const key = `${code[state]}${code[after[j]!]}` as const;
    matrix[key]++;
  }
  const unsafe = before.some((state) => state !== "covered");
  return {
    ...matrix,
    hidden: unsafe ? matrix.CW : 0,
    opportunities: unsafe ? matrix.CC + matrix.CP + matrix.CW : 0,
  };
};

const net = () => ({ marks: 0, adapter: 0, final: 0 });
const summarize = (group: string, pairs: Pair[]) => {
  const incident = new Map<string, ReturnType<typeof net>>();
  const family = new Map<string, ReturnType<typeof net>>();
  const hiddenG = new Set<string>(),
    hiddenN = new Set<string>(),
    eligibleG = new Set<string>(),
    eligibleN = new Set<string>();
  const totals = { gA: 0, nA: 0, gP: 0, nP: 0, gF: 0, nF: 0 };
  const matrix = transitions([], []);
  let reverseHidden = 0,
    reverseOpportunities = 0;
  for (const { row, g, n } of pairs) {
    const [label, id] = row.id.split("/");
    if (!label || !id || g.length !== row.gold.length || n.length !== g.length)
      throw Error("Incomplete pair");
    const a = g.map((m) => m.final),
      b = n.map((m) => m.final);
    const forward = transitions(a, b),
      reverse = transitions(b, a);
    for (const k of Object.keys(matrix) as (keyof typeof matrix)[]) matrix[k] += forward[k];
    reverseHidden += reverse.hidden;
    reverseOpportunities += reverse.opportunities;
    if (forward.hidden) hiddenG.add(id);
    if (reverse.hidden) hiddenN.add(id);
    if (forward.opportunities) eligibleG.add(id);
    if (reverse.opportunities) eligibleN.add(id);
    const base = incident.get(id) ?? net(),
      stratum = family.get(label) ?? net();
    for (const [j, l] of g.entries()) {
      const r = n[j]!;
      const w = (s: State) => Number(s === "whole");
      totals.gA += w(l.adapter);
      totals.gP += w(l.policy);
      totals.gF += w(l.final);
      totals.nA += w(r.adapter);
      totals.nP += w(r.policy);
      totals.nF += w(r.final);
      for (const unit of [base, stratum]) {
        unit.marks++;
        unit.adapter += w(r.adapter) - w(l.adapter);
        unit.final += w(r.final) - w(l.final);
      }
    }
    incident.set(id, base);
    family.set(label, stratum);
  }
  const units = Array.from(incident.values());
  const marks = units.reduce((s, u) => s + u.marks, 0);
  const adapter = totals.nA - totals.gA,
    final = totals.nF - totals.gF;
  const pp = (v: number) => Number((100 * v).toFixed(5));
  const means = (groups: typeof units) => {
    const average = (key: "adapter" | "final") =>
      groups.reduce((s, v) => s + v[key] / v.marks, 0) / groups.length;
    return [
      pp(average("adapter")),
      pp(average("final")),
      pp(average("final") - average("adapter")),
    ] as const;
  };
  const [incidentA, incidentF, incidentChange] = means(units);
  const [familyA, familyF, familyChange] = means(Array.from(family.values()));
  return {
    group,
    incidents: units.length,
    marks,
    ...totals,
    adapter,
    final,
    change: pp((final - adapter) / marks),
    incidentA,
    incidentF,
    incidentChange,
    familyA,
    familyF,
    familyChange,
    negative: units.filter((u) => u.final < u.adapter).length,
    tied: units.filter((u) => u.final === u.adapter).length,
    positive: units.filter((u) => u.final > u.adapter).length,
    ...matrix,
    reverseHidden,
    reverseOpportunities,
    hiddenIncidents: hiddenG.size,
    eligibleIncidents: eligibleG.size,
    reverseHiddenIncidents: hiddenN.size,
    reverseEligibleIncidents: eligibleN.size,
  };
};

export const stageReport = (pairs: Pair[]) => {
  const positive = pairs.filter((p) => p.row.gold.length);
  const families = new Set(positive.map((p) => p.row.id.split("/")[0]!));
  const groups = new Map<string, Pair[]>();
  for (const pair of positive) {
    const { row } = pair;
    const [family, , position] = row.id.split("/");
    const labels = ["all", row.format, position + "-" + row.format];
    if (row.format !== "plain") labels.push("styled");
    for (const subset of labels.slice()) {
      if (!["all", "styled", "block"].includes(subset)) continue;
      labels.push(subset + "-family-" + family);
      for (const f of families) if (f !== family) labels.push(subset + "-without-" + f);
    }
    for (const key of labels) {
      const members = groups.get(key) ?? [];
      members.push(pair);
      groups.set(key, members);
    }
  }
  return Array.from(groups, ([group, members]) => summarize(group, members));
};
