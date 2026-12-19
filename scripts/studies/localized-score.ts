import { isGivenName, isSurname } from "../../src/core/generate/givenNames.ts";
import { pairedChanges, touchedControl, type ControlledCase } from "./coverage-delta.ts";

type Observation = Parameters<ReturnType<typeof pairedChanges>["record"]>[1];
const counts = () => ({
  documents: 0,
  whole: 0,
  incomplete: 0,
  exact: 0,
  alarm: 0,
  mixed: 0,
  unsafe: 0,
  excess: 0,
});

// Each field probe has one marked value or none. Complete coverage can
// come from multiple spans, but only a single matching span is exact.
const measure = (row: ControlledCase, observation: Observation) => {
  if (row.gold.length > 1) throw Error("Multiple targets in " + row.id);
  const { spans, unsafe } = observation;
  const mark = row.gold[0];
  const total = spans.reduce((sum, span) => sum + span.sourceEnd - span.sourceStart, 0);
  const covered = mark
    ? spans.reduce(
        (sum, span) =>
          sum +
          Math.max(0, Math.min(span.sourceEnd, mark.end) - Math.max(span.sourceStart, mark.start)),
        0,
      )
    : 0;
  return {
    documents: 1,
    whole: Number(!!mark && !covered),
    incomplete: Number(!!mark && covered < mark.end - mark.start),
    exact: Number(
      !!mark && spans.some((s) => s.sourceStart === mark.start && s.sourceEnd === mark.end),
    ),
    alarm: Number(!mark && spans.length > 0),
    mixed: Number(touchedControl(row, spans)),
    unsafe: Number(unsafe),
    excess: total - covered,
  };
};

// Use the annotation to stratify after inference. Dictionary membership
// is independent of the additional shape checks in plausibleFieldName.
export const nameVocabulary = ({ input, gold }: ControlledCase) => {
  const mark = gold[0]!;
  const words = input.slice(mark.start, mark.end).normalize("NFC").split(/\s+/);
  const first = isGivenName(words[0]!);
  const last = isSurname(words.at(-1)!);
  if (first && last) return "both";
  if (first) return "given";
  if (last) return "surname";
  return "neither";
};

const groupNames = (row: ControlledCase) => {
  const { id, format } = row;
  const [role, label, , style] = id.split("/");
  const groups = ["all", "label/" + label, "layout/" + format];
  if (role === "name" || role === "message") return [...groups, role];
  if (role === "surname" || role === "action") return [...groups, role, role + "/style/" + style];
  if (role !== "controls") {
    const membership = "vocabulary/" + nameVocabulary(row);
    return [...groups, "style/" + style, membership, membership + "/style/" + style];
  }
  const neighbor = ["metadata", "placeholder", "next", "flag", "code"].includes(format);
  return [...groups, neighbor ? "neighbor" : "message"];
};

const group = () => ({ before: counts(), after: counts(), delta: pairedChanges() });
const keys = Object.keys(counts()) as (keyof ReturnType<typeof counts>)[];

// The original control runs through the next key. Isolate the action so
// a damaged separator or state label cannot count as a lost verb.
export const actionRange = ({ input, gold }: ControlledCase) => {
  const offset = gold[0]!.end;
  const match = input.slice(offset).match(/^ +(.*?)(?:\nstate:| \| state=| state=)/u);
  if (!match?.[1]) throw Error("Missing action before state field");
  const start = input.indexOf(match[1], offset);
  return { start, end: start + match[1].length };
};

export const localizedReport = () => {
  const groups = new Map<string, ReturnType<typeof group>>();
  const add = (names: string[], row: ControlledCase, a: Observation, b: Observation) => {
    const initial = measure(row, a);
    const final = measure(row, b);
    for (const key of names) {
      const current = groups.get(key) ?? group();
      current.delta.record(row, a, b);
      for (const metric of keys) {
        current.before[metric] += initial[metric];
        current.after[metric] += final[metric];
      }
      groups.set(key, current);
    }
  };
  const record = (row: ControlledCase, a: Observation, b: Observation) => {
    add(groupNames(row), row, a, b);
    if (row.id.startsWith("action/")) {
      add(["action/text"], { ...row, controls: [actionRange(row)] }, a, b);
    }
  };
  const summary = () =>
    Object.fromEntries(
      Array.from(
        groups,
        ([key, { before, after, delta }]) =>
          [key, { before, after, changes: delta.counts }] as const,
      ),
    );
  return { record, summary };
};
