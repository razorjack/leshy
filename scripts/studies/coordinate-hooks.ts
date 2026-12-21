/// <reference types="node" />
import { execFileSync } from "node:child_process";
import { registerHooks } from "node:module";
import { fileURLToPath } from "node:url";
import type { Span } from "../../src/core/types.ts";

// Preload only in a dedicated replay process. Read the frozen engine directly
// from Git, leaving the working tree and the installed desktop worker untouched.
const root = new URL("../../src/core/", import.meta.url).href;
const revision =
  process.env.LESHY_CROSSING_TRACE === "1"
    ? "0740c6ee0e4bc167fed8695b79e2e0ed26f7ac93"
    : "8f6254f6f7e74d39d13dfbd187c39f93acf7eaee";
type Observe = (stage: string, spans: Span[]) => void;
let observe: Observe | undefined;
export const watching = (fn?: Observe) => {
  observe = fn;
};
export const note: Observe = (stage, spans) => observe?.(stage, spans);
type Bypass = "none" | "style" | "punctuation" | "field";
let bypass: Bypass = "none";
export const relaxing = (mode: Bypass) => {
  bypass = mode;
};
export const checkField = () => bypass !== "field";
export const bracketInput = (text: string) =>
  bypass === "style" ? text.replaceAll("\x1b[", "\x1b ") : bypass === "punctuation" ? "" : text;

const instrument = (file: string, source: string) => {
  let result = source;
  const replace = (anchor: string, replacement: string) => {
    if (result.split(anchor).length !== 2) throw Error("Unexpected frozen source: " + anchor);
    result = result.replace(anchor, () => replacement);
  };
  const before = (anchor: string, statement: string) =>
    replace(anchor, statement + "\n  " + anchor);
  if (file === "engine.ts") {
    before("const spans = terminalSpans(", 'note("scan",original.spans);');
    before("const values = trimPrintedSyntax(", 'note("terminal",spans);');
    before("const lists = separateNames(", 'note("syntax",values);');
    before("return applySelections(input, lists", 'note("lists",lists);');
    before("const detectorsById = new Map(", 'note("selections",spans);');
  } else if (file === "detect/resolve.ts") {
    before("const semanticSpans = filterSemantic(", 'note("detectors",detectedSpans);');
    before("const companies = bareCompanies(", 'note("semantic",candidates);');
    before("const mergedSpans = dropWeakGuesses(", 'note("protected",visibleCandidates);');
    replace(
      "const mergedSpans = dropWeakGuesses(mergeAdjacent(visibleCandidates, input), input, detectors);",
      'const adjacent=mergeAdjacent(visibleCandidates,input); note("merge",adjacent); const mergedSpans=dropWeakGuesses(adjacent,input,detectors); note("weak",mergedSpans);',
    );
    replace(
      "const settledSpans = settleOverlaps(allowed(mergedSpans), detectors, input);",
      'const preserved=allowed(mergedSpans); note("preserve",preserved); const settledSpans=settleOverlaps(preserved,detectors,input); note("overlaps",settledSpans);',
    );
    before("const filled = fillGaps(completed, repeatSpans, input);", 'note("letters",completed);');
    before("const spans = filterServices(input,", 'note("repeats",filled);');
    before("const linked = localContacts(", 'note("services",spans);');
    before("const joined = joinDeclaredNames(", 'note("links",linked);');
    before("if (!businesses.length) return { spans: joined", 'note("names",joined);');
  } else if (file === "detect/semanticNoise.ts") {
    replace(
      'if (/["[\\]{}<>]/.test(text)) return true;',
      'if (/["[\\]{}<>]/.test(bracketInput(text))) return true;',
    );
    replace(
      "const accepted = alignEscapes(semantic, input)",
      "const pieces = alignEscapes(semantic, input)",
    );
    replace(
      ".flatMap((span) => trimSyntax(span, syntax, input))",
      '.flatMap((span) => trimSyntax(span, syntax, input)); note("pieces",pieces); const accepted = pieces',
    );
    for (const [condition, reason] of [
      ["FIXED_PHRASE.test(span.text) && !intersects(parties, span)", "phrase"],
      ["isFieldName(span, input)", "field"],
    ] as const) {
      replace(
        "if (" + condition + ") return false;",
        "if (" +
          (reason === "field" ? "checkField() && " : "") +
          condition +
          ') { note("reject-' +
          reason +
          '",[span]); return false; }',
      );
    }
    replace(
      "if (isNoise(span, input) || isCodeName(span, input)) return false;",
      'if(isNoise(span,input)){note("reject-noise",[span]); return false;} if(isCodeName(span,input)){note("reject-code",[span]);return false;}',
    );
    before(
      "return completeNames(input, accepted, syntax, structural);",
      'note("accepted",accepted);',
    );
  } else return source;
  return (
    "import {note,bracketInput,checkField} from " + JSON.stringify(import.meta.url) + ";\n" + result
  );
};

registerHooks({
  load(url, context, next) {
    if (!url.startsWith(root) || !url.endsWith(".ts")) return next(url, context);
    const file = fileURLToPath(url).slice(fileURLToPath(root).length);
    const source = execFileSync("git", ["show", revision + ":src/core/" + file], {
      encoding: "utf8",
      maxBuffer: 8000000,
    });
    const frozen = process.env.LESHY_UNINSTRUMENTED === "1";
    return {
      shortCircuit: true,
      format: "module-typescript",
      source: frozen ? source : instrument(file, source),
    };
  },
});
