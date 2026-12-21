import { styles } from "../../src/core/detect/terminal.ts";
import type { ScrubResult } from "../../src/core/types.ts";
import type { Case } from "../climb/data.ts";
import { digest, report, score } from "../climb/score.ts";
import { comparisonCases } from "../comparison/corpus.ts";
import { development, validation } from "../race/corpus.ts";
import { accentCases } from "./accents.ts";
import { bareLines } from "./bare-lines.ts";
import { paintedCases } from "./painted.ts";
import { cueCases } from "./context-cues.ts";
import { ownerCases } from "./context-owner-panel.ts";
import { contextCases } from "./context-panel.ts";
import { desktopIncidents, plainInspect } from "./desktop-incidents.ts";
import { emptyLines } from "./empty-lines.ts";
import { nodeRecords } from "./node-records.ts";
import { programValues } from "./program-values.ts";
import { quotedCases } from "./quoted-values.ts";
import { scriptReferences } from "./script-references.ts";
import { lineEdits } from "./line-edits.ts";
import { shiftCases } from "./shift.ts";
import { terminalCases } from "./terminal.ts";
import { sealedPanel } from "./sealed-panel.ts";
import { transferPanel } from "./transfer-panel.ts";
import { variableLogs } from "./variable-logs.ts";
import { editCases } from "./worker-edits.ts";

const alignmentCases = (): Case[] => {
  const rows: Case[] = [];
  for (const [index, marker] of ["▁▂▃▄▅▆▇█", "a▁b", "▁", "\ud800", "\udfff", "🌲"].entries()) {
    for (const name of ["Zoë Navarro", "Lena Birch", "José Abreu", "Ewa Kurek"]) {
      const field = "full_name=" + JSON.stringify(name);
      for (const [side, input] of [marker + "\n" + field, field + "\n" + marker].entries()) {
        const start = input.indexOf(name);
        const gold = [{ start, end: start + name.length, type: "person" }];
        rows.push({ id: [index, name, side].join("/"), input, format: "alignment", gold });
      }
    }
  }
  return rows;
};

const suites = new Map<string, () => Case[]>([
  ["painted", paintedCases],
  ["cues", cueCases],
  ["cues-next", () => cueCases(true)],
  ["owner", ownerCases],
  ["context-pilot", () => contextCases("pilot")],
  ["context-transfer", () => contextCases("transfer")],
  ["independent", transferPanel],
  ["sealed", sealedPanel],
  ["shift", shiftCases],
  ["line-edits", lineEdits],
  ["shift-short", () => shiftCases().filter((row) => row.id.startsWith("short/"))],
  ["alignment", alignmentCases],
  ["quoted", quotedCases],
  ["incidents", desktopIncidents],
  ["plain-inspect", plainInspect],
  ["history", comparisonCases],
  ["develop", development],
  ["validation", validation],
  ["printed", () => nodeRecords("development")],
  ["program", programValues],
  ["bare", () => bareLines("development")],
  ["terminal", () => terminalCases("explore")],
  ["accents", () => accentCases("development")],
  ["scripts", () => scriptReferences("explore")],
  ["empty", () => emptyLines("development")],
  ["edits", editCases],
  ["variable", variableLogs],
]);

export const desktopCases = (suite: string): Case[] => {
  if (suite.startsWith("styled-"))
    return desktopCases(suite.slice(7)).filter((row) => styles(row.input));
  const cases = suites.get(suite);
  if (!cases) throw Error("Unknown desktop suite: " + suite);
  return cases();
};

// Match the original comparison's nested parse check. An invalid output
// must remain visible in the report even if the detector covered every mark.
const embeddedInvalid = (row: Case, result: ScrubResult) => {
  if (row.format !== "event") return false;
  try {
    const outer = JSON.parse(result.output);
    if (typeof outer.raw !== "string") return true;
    JSON.parse(outer.raw);
    return false;
  } catch {
    return true;
  }
};

export const desktopOutcome = (row: Case, result: ScrubResult) => {
  const audit = report();
  score(audit, row, result);
  const indexes = (kind: string) =>
    audit.issues.filter((issue) => issue.kind === kind).map((issue) => issue.index);
  return {
    ...audit.counts,
    nested: Number(embeddedInvalid(row, result)),
    wholeIndexes: indexes("whole"),
    partialIndexes: indexes("fragment"),
    ranges: result.replacements.map(
      ({ sourceStart, sourceEnd }) => [sourceStart, sourceEnd] as const,
    ),
    output: digest(result),
  };
};

export type DesktopOutcome = ReturnType<typeof desktopOutcome>;
