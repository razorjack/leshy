/// <reference types="node" />
import { filterSemantic } from "../../src/core/detect/semanticNoise.ts";
import type { Span } from "../../src/core/types.ts";
import { scrub } from "../../src/core/engine.ts";
import { candidate } from "../race/tracks/nym.ts";
import { desktopCases, desktopOutcome } from "./desktop-choice.ts";
import { desktopReport, readDesktopPass } from "./desktop-report.ts";
import { modelView } from "./style-projection.ts";

const { config } = candidate.build(candidate.defaults);
const rows = desktopCases("variable");

const compareRenderings = (original: string, projected: string) => {
  const raw = readDesktopPass(original);
  const visible = readDesktopPass(projected);
  if (
    raw.model !== "nym" ||
    raw.suite !== "variable" ||
    visible.model !== "nym-visible" ||
    visible.suite !== "styled-variable"
  )
    throw Error("Expected original and projected Nym variable logs");
  const styled = desktopCases(visible.suite);
  if (
    desktopReport(rows, raw, raw).delta.validPairs !== rows.length ||
    desktopReport(styled, visible, visible).delta.validPairs !== styled.length
  )
    throw Error("Incomplete comparison");
  const groups = new Map<
    string,
    { plain: number; projected: number; newlyExposed: number; recovered: number }
  >();
  for (const [i, row] of styled.entries()) {
    const plain = rows[2 * i]!;
    if (plain.id !== row.id.replace(/color$/, "plain") || modelView(row.input).text !== plain.input)
      throw Error("Unpaired inputs");
    const counts = groups.get(row.format) ?? {
      plain: 0,
      projected: 0,
      newlyExposed: 0,
      recovered: 0,
    };
    const before = raw.records[2 * i]!.whole;
    const after = visible.records[i]!.whole;
    counts.plain += before;
    counts.projected += after;
    counts.newlyExposed += Number(after > before);
    counts.recovered += Number(before > after);
    groups.set(row.format, counts);
  }
  console.table(Object.fromEntries(groups));
};
if (process.argv.length > 2) compareRenderings(process.argv[2]!, process.argv[3]!);

// Isolate the semantic filter from later terminal processing. Blanking
// the bracket is an artificial same-width control, not a valid color code.
const accepted = (source: string, span: Span, text: string) => {
  const input = source.slice(0, span.start) + text + source.slice(span.end);
  const hits = filterSemantic([{ ...span, text }], [], config.detectors, {
    input,
    recordSyntax: [],
    keyValues: [],
  });
  return Number(hits.length > 0);
};

// Hold the visible prediction and score fixed across each rendering.
// The space after the name crosses the reset only in the colored source.
for (const suffix of ["", " ", " »"]) {
  for (const format of ["dialogue-plain", "dialogue-color"]) {
    const cases = rows.filter((row) => row.format === format && row.gold.length > 0);
    if (!cases.length) throw Error("Missing dialogue cases");
    let whole = 0;
    let partial = 0;
    let excess = 0;
    let acceptedRaw = 0;
    let acceptedWithoutBracket = 0;
    for (const row of cases) {
      const mark = row.gold[0]!;
      const name = row.input.slice(mark.start, mark.end);
      const view = modelView(row.input);
      const start = view.text.indexOf(name);
      const end = start + name.length + suffix.length;
      if (start < 0 || !view.text.startsWith(name + " »", start))
        throw Error("Unexpected dialogue");
      const prediction = view.project({
        start,
        end,
        text: name + suffix,
        type: "person",
        source: "semantic",
        detector: "person",
        score: 0.99,
      });
      acceptedRaw += accepted(row.input, prediction, prediction.text);
      acceptedWithoutBracket += accepted(
        row.input,
        prediction,
        prediction.text.replace("\x1b[0m", "\x1b 0m"),
      );
      const result = await scrub(row.input, { config, semantic: async () => [prediction] });
      const outcome = desktopOutcome(row, result);
      if (outcome.violations || outcome.nested) throw Error("Invalid output for " + row.id);
      whole += outcome.whole;
      partial += outcome.partialIndexes.length;
      excess += outcome.excess;
    }
    console.log({
      format,
      suffix,
      cases: cases.length,
      whole,
      partial,
      excess,
      acceptedRaw,
      acceptedWithoutBracket,
    });
  }
}
