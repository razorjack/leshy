import { sgrPattern } from "./terminalStyle.ts";
import { qualifiedRanges, type QualifiedRange } from "./qualified.ts";
import { filterControlLabels } from "./controlLabels.ts";
import type { Span } from "../types.ts";
import { intersects, sortMerged, subtract, type Range } from "./ranges.ts";
import { operationalRanges } from "./operational.ts";
import { diagnosticRanges } from "./diagnostics.ts";
import type { KeyValue } from "./keyContext.ts";
import { partyFields } from "./semanticNoise.ts";

const SGR = new RegExp("\x1b" + sgrPattern, "g");

export const unstyled = (text: string) => (text.includes("\x1b[") ? text.replace(SGR, "") : text);
export const styles = (text: string) =>
  text.includes("\x1b[") ? (text.match(SGR)?.join("") ?? "") : "";

interface Scan {
  spans: Span[];
  protectedRanges: Range[];
  fields: KeyValue[];
  captions: Range[];
}

// Map raw boundaries to visible boundaries. Map individual code units
// in reverse so a reset immediately after a value stays outside its span.
const offsets = (source: string, text: string) => {
  const raw = new Uint32Array(text.length);
  const visible = new Uint32Array(source.length + 1);
  let i = 0;
  let j = 0;
  const copy = (end: number) => {
    while (i < end) {
      raw[j] = i;
      visible[i] = j;
      i++;
      j++;
    }
  };
  for (const match of source.matchAll(SGR)) {
    copy(match.index);
    i += match[0].length;
    visible.fill(j, match.index, i);
  }
  copy(source.length);
  visible[i] = j;
  const project = ({ start, end }: Range) => ({ start: visible[start]!, end: visible[end]! });
  const restore = (span: Span) => {
    const start = raw[span.start]!,
      end = raw[span.end - 1]! + 1;
    return { ...span, start, end, text: source.slice(start, end) };
  };
  const styled = ({ start, end }: Range) => {
    const left = start ? raw[start - 1]! + 1 : 0;
    const right = raw[end] ?? source.length;
    return right - left > end - start;
  };
  return { project, restore, styled };
};

const fragments = (span: Span, excluded: Range[], text: string) =>
  subtract(excluded, span).map(({ start, end }) => ({
    ...span,
    start,
    end,
    text: text.slice(start, end),
  }));

const styledLabels = (text: string, fields: KeyValue[], styled: (r: Range) => boolean) => {
  const parties = partyFields(fields, text);
  const labels = [...operationalRanges(text, fields), ...diagnosticRanges(text)];
  return labels.filter((range) => styled(range) && !intersects(parties, range));
};

// A color command can hide the SELECT or job prefix on the raw line.
// The second colon of a visible qualified symbol then starts a spurious
// field value. Only discard whole syntax, never a following argument.
const qualifiedValues = (text: string) => {
  const symbols = new Map<number, QualifiedRange>();
  for (const symbol of qualifiedRanges(text)) {
    const colon = text.indexOf("::", symbol.start) + 1;
    // A qualified call can look like a cast. Its number may be a secret.
    if (!symbols.has(colon)) symbols.set(colon, symbol);
  }
  return (start: number, end: number) => {
    const symbol = symbols.get(start);
    if (!symbol || end < symbol.end) return false;
    const tail = text.slice(symbol.end, end);
    if (!tail) return true;
    if (symbol.kind === "cast")
      return tail === ")" || /^:(?:varchar|char|varbit)\(\d{1,6}\)$/i.test(text.slice(start, end));
    return (
      symbol.kind === "call" && /^\([a-z_]\w{0,63}:$/i.test(tail) && /\s/.test(text[end] ?? "")
    );
  };
};

// Allow a lone "=" fragment to survive as syntax when a rule on the
// visible text found the value. Cutting it out of a wider prediction
// would change the seed for the remaining text.
const assignmentSeparators = (
  text: string,
  fields: KeyValue[],
  clean: Span[],
  styled: (range: Range) => boolean,
) => {
  const starts = new Set(clean.map((span) => span.start));
  const separators = new Set<number>();
  for (const { key, quoted, valueStart } of fields) {
    const start = valueStart - 1;
    if (quoted || text[start] !== "=" || !starts.has(valueStart)) continue;
    if (start < key.length || text.slice(start - key.length, start) !== key) continue;
    if (styled({ start, end: valueStart })) separators.add(start);
  }
  return separators;
};

// Raw predictions can include a color sequence. Removing styles and
// subtracting the matched value may leave just a delimiter.
const printedSeparators = (text: string, fields: KeyValue[], styled: (range: Range) => boolean) => {
  const syntax = new Set<number>();
  for (const { quoted, valueStart, valueEnd } of fields) {
    if (!quoted) continue;
    const start = valueStart - 1,
      quote = text[start];
    if (!quote || !["'", '"', "`"].includes(quote) || text[valueEnd] !== quote) continue;
    if (!styled({ start, end: valueEnd + 1 })) continue;
    syntax.add(start);
    syntax.add(valueEnd);
    if (text[valueEnd + 1] === ",") syntax.add(valueEnd + 1);
  }
  return syntax;
};

// Recover fields on the visible line, then fill uncovered ranges with
// the original detections. Reuse the single model pass on raw input.
export const terminalSpans = (
  input: string,
  original: Scan,
  scanRules: (text: string) => Scan,
  keep: string[],
) => {
  const text = unstyled(input);
  if (text === input) return filterControlLabels(input, original.spans, original.captions);
  const { project, restore, styled } = offsets(input, text);
  const rules = scanRules(text);
  const protectedRaw = original.protectedRanges.map(project).filter((r) => r.start < r.end);
  const excluded = sortMerged([...rules.protectedRanges, ...protectedRaw]);
  const clean = rules.spans.flatMap((span) => fragments(span, excluded, text));
  const taken = sortMerged([...excluded, ...clean]);
  const syntax = sortMerged([...taken, ...styledLabels(text, rules.fields, styled)]);
  const syntaxValue = qualifiedValues(text);
  const delimiters = printedSeparators(text, rules.fields, styled);
  const assignments = assignmentSeparators(text, rules.fields, clean, styled);
  const extra = original.spans.flatMap((span) => {
    const { start, end } = project(span);
    if (start === end) return [];
    if (span.source === "key-context" && !span.validated && syntaxValue(start, end)) return [];
    const value = text.slice(start, end);
    // A hit such as "0m=" ends in the field separator after a reset.
    if (value !== span.text && /^[ \t]*[=:]?[ \t]*$/.test(value)) return [];
    const blocked = span.source === "semantic" ? syntax : taken;
    return fragments({ ...span, start, end, text: value }, blocked, text).filter((part) => {
      if (part.validated || part.end - part.start !== 1) return true;
      if (part.source === "semantic" && assignments.has(part.start)) return false;
      return !delimiters.has(part.start);
    });
  });
  const kept = new Set(keep);
  const merged = [...clean, ...extra].sort((a, b) => a.start - b.start);
  return filterControlLabels(text, merged, rules.captions)
    .map(restore)
    .filter((span) => !kept.has(span.text));
};
