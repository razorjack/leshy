/// <reference types="node" />
import { createHash } from "node:crypto";
import type { ScrubResult } from "../../src/core/types.ts";
import type { Case } from "./data.ts";

export const digest = (value: unknown) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");

const counts = () => ({
  documents: 0,
  errors: 0,
  violations: 0,
  occurrences: 0,
  whole: 0,
  identifying: 0,
  unsafeDocuments: 0,
  cleanDocuments: 0,
  falseAlarms: 0,
  excess: 0,
  inexact: 0,
  uncovered: 0,
});
export type Counts = ReturnType<typeof counts>;
export type Issue = { id: string; kind: string; index: number };
export const report = () => ({ counts: counts(), risks: [] as string[], issues: [] as Issue[] });
export type Report = ReturnType<typeof report>;

const flag = (report: Report, id: string, kind: string, index = -1) => {
  report.issues.push({ id, kind, index });
  if (
    [
      "error",
      "fidelity",
      "syntax",
      "unchanged",
      "regression",
      "unstable",
      "whole",
      "blanket",
    ].includes(kind)
  ) {
    report.risks.push(digest([id, kind, index]));
  }
};

export const failure = (report: Report, example: Case) => {
  report.counts.documents++;
  report.counts.errors++;
  flag(report, example.id, "error");
  // A failed scan provides no evidence of coverage. Charge every marked value.
  measure(
    report,
    example,
    { output: example.input, replacements: [], leftovers: [] },
    example.input.split(""),
  );
};

const integrity = (input: string, result: ScrubResult) => {
  let source = 0,
    output = 0;
  for (const { start, end, sourceStart, sourceEnd, fake } of result.replacements) {
    if (
      ![start, end, sourceStart, sourceEnd].every(Number.isInteger) ||
      sourceStart < source ||
      sourceEnd <= sourceStart ||
      sourceEnd > input.length ||
      start < output ||
      end <= start ||
      end > result.output.length ||
      input.slice(source, sourceStart) !== result.output.slice(output, start) ||
      result.output.slice(start, end) !== fake
    )
      return "fidelity";
    if (input.slice(sourceStart, sourceEnd) === fake) return "unchanged";
    source = sourceEnd;
    output = end;
  }
  if (input.slice(source) !== result.output.slice(output)) return "fidelity";
  if (/^\s*[[{]/.test(input)) {
    try {
      JSON.parse(input);
    } catch {
      return;
    }
    try {
      JSON.parse(result.output);
    } catch {
      return "syntax";
    }
  }
};

const meaningful = (text: string, type: string) => {
  const content =
    type === "org" ? text.replace(/(?<![\p{L}\p{N}])(?:and|und|i)(?![\p{L}\p{N}])/giu, "") : text;
  return content.match(/[\p{L}\p{N}]/gu)?.length ?? 0;
};

// Keep positions opaque in the validation journal. An existing partial
// miss may shrink, but it must not shift to a previously protected offset.
const unitPrefix = "unit:";
const recordGaps = (report: Report, example: Case, remaining: string[]) => {
  for (const { start, end } of example.gold) {
    for (let offset = start; offset < end; offset++) {
      if (remaining[offset]) report.risks.push(unitPrefix + digest([example.id, offset]));
    }
  }
};

const measure = (report: Report, example: Case, result: ScrubResult, remaining: string[]) => {
  recordGaps(report, example, remaining);
  const { id, input, gold } = example;
  const { counts } = report;
  // An untouched repeat elsewhere is charged at its own source offset.
  const exposed = new Set(
    gold.flatMap(({ start, end }) => {
      const value = input.slice(start, end);
      return remaining.slice(start, end).join("") === value ? [value] : [];
    }),
  );
  let unsafe = false;
  for (const [index, { start, end, type }] of gold.entries()) {
    const value = input.slice(start, end);
    const left = remaining.slice(start, end).join("");
    const visible = !exposed.has(value) && result.output.includes(value) ? value : left;
    const characters = meaningful(visible, type);
    counts.occurrences++;
    counts.uncovered += left.length;
    counts.excess -= value.length - left.length;
    const exact = result.replacements.some(
      (span) => span.sourceStart === start && span.sourceEnd === end && span.type === type,
    );
    if (!exact) counts.inexact++;
    if (characters > 0) {
      unsafe = true;
      counts.identifying += characters;
      if (characters === meaningful(value, type)) {
        counts.whole++;
        flag(report, id, "whole", index);
      } else flag(report, id, "fragment", index);
    } else if (left) flag(report, id, "separator", index);
    else if (!exact) flag(report, id, "inexact", index);
  }
  if (unsafe) counts.unsafeDocuments++;
};

export const score = (report: Report, example: Case, result: ScrubResult, stable = true) => {
  const { input, id, fragments } = example;
  const { counts } = report;
  counts.documents++;
  const defect = stable ? integrity(input, result) : "unstable";
  if (defect) {
    counts.violations++;
    // An invalid result cannot establish coverage for the incumbent.
    if (!fragments) recordGaps(report, example, input.split(""));
    flag(report, id, defect);
    return;
  }
  if (fragments) {
    for (const [i, fragment] of fragments.entries()) {
      if (result.output.includes(fragment)) {
        counts.violations++;
        flag(report, id, "regression", i);
      }
    }
    return;
  }
  const before = counts.excess;
  const remaining = input.split("");
  for (const span of result.replacements) {
    remaining.fill("", span.sourceStart, span.sourceEnd);
    counts.excess += span.sourceEnd - span.sourceStart;
  }
  measure(report, example, result, remaining);
  if (!example.gold.length) {
    counts.cleanDocuments++;
    if (result.replacements.length) counts.falseAlarms++;
  }
  if (counts.excess > before) flag(report, id, "excess");
  if (example.gold.length && remaining.every((char) => !char) && counts.excess > before) {
    counts.violations++;
    flag(report, id, "blanket");
  }
};

const priority = [
  "errors",
  "violations",
  "whole",
  "identifying",
  "unsafeDocuments",
  "falseAlarms",
  "excess",
  "inexact",
  "uncovered",
] as const;

export type Summary = Pick<Report, "counts" | "risks">;
export const compare = (base: Summary, next: Summary) => {
  const known = new Set(base.risks);
  let regressions = 0;
  let lostUnits = 0;
  for (const risk of next.risks) {
    if (known.has(risk)) continue;
    if (risk.startsWith(unitPrefix)) lostUnits++;
    else regressions++;
  }
  const changes = priority
    .map((key) => ({ key, delta: next.counts[key] - base.counts[key] }))
    .filter((change) => change.delta !== 0);
  const worse = changes[0]?.delta ?? 0;
  const blocked =
    regressions > 0 ||
    lostUnits > 0 ||
    base.counts.documents !== next.counts.documents ||
    next.counts.falseAlarms >
      base.counts.falseAlarms +
        Math.max(0, next.counts.cleanDocuments - base.counts.cleanDocuments);
  let verdict = "tie";
  if (blocked || worse > 0) verdict = "reject";
  else if (worse < 0) verdict = "better";
  return { verdict, regressions, lostUnits, changes };
};
