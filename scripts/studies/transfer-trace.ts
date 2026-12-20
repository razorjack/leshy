/// <reference types="node" />
import { readFileSync } from "node:fs";
import userConfig from "../../leshy.config.ts";
import { resolveConfig, type ResolvedConfig } from "../../src/core/config.ts";
import { scrub } from "../../src/core/engine.ts";
import { styles } from "../../src/core/detect/terminal.ts";
import { filterSemantic } from "../../src/core/detect/semanticNoise.ts";
import type { Span } from "../../src/core/types.ts";
import { restore, type Prediction } from "../climb/evaluate.ts";
import { digest } from "../climb/score.ts";
import type { Case } from "../climb/data.ts";
import { desktopCases, desktopOutcome, type DesktopOutcome } from "./desktop-choice.ts";
import { desktopReport, readDesktopPass } from "./desktop-report.ts";
import { desktopNym } from "./nym-config.ts";
import { exposure } from "./transfer-report.ts";
import { modelView } from "./style-projection.ts";

type Mark = Case["gold"][number];
type Range = Pick<Span, "start" | "end">;
type Pass = ReturnType<typeof readDesktopPass>;
const letters = (input: string, mark: Mark) =>
  Array.from(input.slice(mark.start, mark.end).matchAll(/[\p{L}\p{N}]/gu), (match) => ({
    start: mark.start + match.index,
    end: mark.start + match.index + match[0].length,
  }));
export const evidence = (input: string, mark: Mark, spans: Range[]) => {
  const units = letters(input, mark);
  if (!units.length) throw Error("No identifying characters");
  const covered = units.filter((u) =>
    spans.some((s) => s.start <= u.start && u.end <= s.end),
  ).length;
  if (!covered) return "whole";
  return covered === units.length ? "covered" : "partial";
};
const ranges = (result: DesktopOutcome) => result.ranges.map(([start, end]) => ({ start, end }));
const accepted = (config: ResolvedConfig, input: string, span: Span, mark: Mark) => {
  const hits = filterSemantic([span], [], config.detectors, {
    input,
    recordSyntax: [],
    keyValues: [],
  });
  return evidence(input, mark, hits) !== "whole";
};
export const resetProbe = (config: ResolvedConfig, row: Case, mark: Mark, spans: Span[]) => {
  const crossing = spans.filter(
    (s) => styles(s.text) && evidence(row.input, mark, [s]) !== "whole",
  );
  const restored = crossing.some((s) => {
    if (accepted(config, row.input, s, mark)) return false;
    const text = s.text.replaceAll("\x1b[", "\x1b ");
    const input = row.input.slice(0, s.start) + text + row.input.slice(s.end);
    return accepted(config, input, { ...s, text }, mark);
  });
  return { crossing: crossing.length > 0, restored };
};

const totals = () => ({
  documents: 0,
  clean: 0,
  marks: 0,
  adapterWhole: 0,
  adapterPartial: 0,
  adapterAlarms: 0,
  policyWhole: 0,
  policyPartial: 0,
  policyAlarms: 0,
  finalWhole: 0,
  finalPartial: 0,
  finalAlarms: 0,
  policyDropped: 0,
  policyAdded: 0,
  engineDropped: 0,
  engineAdded: 0,
  noAdapterHitAtMiss: 0,
  scoringDifferences: 0,
  newWholeFromPlain: 0,
  newWholeWithCrossing: 0,
  newWholeWithBracketEffect: 0,
});
interface Observation {
  row: Case;
  config: ResolvedConfig;
  adapter: Span[];
  selected: Span[];
  result: DesktopOutcome;
  plain: DesktopOutcome;
}
const count = (
  t: ReturnType<typeof totals>,
  { row, config, adapter, selected, result, plain }: Observation,
) => {
  t.documents++;
  if (!row.gold.length) {
    t.clean++;
    t.adapterAlarms += Number(adapter.length > 0);
    t.policyAlarms += Number(selected.length > 0);
    t.finalAlarms += result.falseAlarms;
    return;
  }
  for (const [j, mark] of row.gold.entries()) {
    t.marks++;
    const a = evidence(row.input, mark, adapter);
    const b = evidence(row.input, mark, selected);
    const c = evidence(row.input, mark, ranges(result));
    t.adapterWhole += Number(a === "whole");
    t.adapterPartial += Number(a === "partial");
    t.policyWhole += Number(b === "whole");
    t.policyPartial += Number(b === "partial");
    t.finalWhole += Number(c === "whole");
    t.finalPartial += Number(c === "partial");
    t.policyDropped += Number(a !== "whole" && b === "whole");
    t.policyAdded += Number(a === "whole" && b !== "whole");
    t.engineDropped += Number(b !== "whole" && c === "whole");
    t.engineAdded += Number(b === "whole" && c !== "whole");
    t.noAdapterHitAtMiss += Number(a === "whole" && c === "whole");
    t.scoringDifferences += Number(c !== exposure(result, j));
    if (exposure(result, j) !== "whole" || exposure(plain, j) === "whole") continue;
    t.newWholeFromPlain++;
    const probe = resetProbe(config, row, mark, selected);
    t.newWholeWithCrossing += Number(probe.crossing);
    t.newWholeWithBracketEffect += Number(probe.restored);
  }
};

const inputs = (rows: Case[], file: string, raw: Pass, visible: Pass) => {
  const traced = readDesktopPass(file);
  const model = traced.model.replace(/-trace$/, "");
  if (
    (model !== "gliner" && model !== "nym") ||
    raw.model !== (model === "gliner" ? "gliner" : "nym-cache") ||
    visible.model !== model + "-visible" ||
    raw.suite !== "independent"
  )
    throw Error("Mismatched model or panel");
  for (const other of [traced, visible])
    if (desktopReport(rows, raw, other).delta.validPairs !== rows.length)
      throw Error("Invalid pass");
  if (digest(traced.records) !== digest(raw.records)) throw Error("Trace changed the output");
  const { trace, traceDigest } = JSON.parse(readFileSync(file, "utf8")) as {
    trace: Prediction[][];
    traceDigest: string;
  };
  if (trace.length !== rows.length || digest(trace) !== traceDigest)
    throw Error("Incomplete prediction trace");
  return { model, trace };
};

const replay = async (file: string, raw: Pass, visible: Pass) => {
  const rows = desktopCases("independent");
  const { model, trace } = inputs(rows, file, raw, visible);
  const { config, select } =
    model === "nym"
      ? desktopNym(userConfig)
      : {
          config: resolveConfig(userConfig),
          select: (_input: string, spans: Span[]) => spans,
        };
  const groups = new Map<string, ReturnType<typeof totals>>();
  for (const [i, row] of rows.entries()) {
    const source = i - (i % 3);
    const plain = raw.records[source]!;
    const view = modelView(row.input);
    if (view.text !== rows[source]!.input) throw Error("Unpaired source");
    for (const pass of [raw, visible]) {
      const project = pass === visible;
      const text = project ? view.text : row.input;
      const adapter = restore(text, trace[project ? source : i]!);
      const selected = select(text, adapter);
      const spans = project ? selected.map(view.project) : selected;
      const result = desktopOutcome(
        row,
        await scrub(row.input, { config, semantic: async () => spans }),
      );
      if (digest(result) !== digest(pass.records[i]))
        throw Error("Replay differs at " + pass.model + " " + row.id);
      const observation = {
        row,
        config,
        plain,
        result,
        selected: spans,
        adapter: project ? adapter.map(view.project) : adapter,
      };
      for (const group of ["all", row.format]) {
        const key = pass.model + "," + group;
        const t = groups.get(key) ?? totals();
        count(t, observation);
        groups.set(key, t);
      }
    }
  }
  return groups;
};

if (import.meta.main) {
  const files = process.argv.slice(2);
  if (!files.length || files.length % 3) throw Error("Expected trace, raw and visible triples");
  console.log(["model", "style", ...Object.keys(totals())].join(","));
  for (let i = 0; i < files.length; i += 3) {
    const groups = await replay(
      files[i]!,
      readDesktopPass(files[i + 1]!),
      readDesktopPass(files[i + 2]!),
    );
    for (const [key, row] of groups) console.log([key, ...Object.values(row)].join(","));
  }
}
