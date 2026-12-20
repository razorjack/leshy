import type { Case } from "../climb/data.ts";
import type { Span } from "../../src/core/types.ts";
import type { Inference } from "../benchmark/v1/inference.ts";

const examples = [
  ["Maja Banik", "redo operation"],
  ["Enes Gür", "retry billing"],
  ["Tara Macrae", "open timeline"],
  ["Luz del Risco", "server sent events"],
  ["Paulina Król", "live reload"],
  ["Sami Al Amir", "data binding error"],
  ["Linh Hạ", "billing cycle"],
  ["Joël Masson", "strict mode"],
  ["Theo Carlsen", "close session"],
  ["Nika Pauk", "select region"],
  ["Jean-Claude Fort", "remote-only build"],
  ["Kim Mason", "push notification"],
  ["Anja Winter", "max buffer"],
  ["Chloé Grangé", "log drain"],
  ["Klara Blau", "test result"],
  ["Nora Mallik", "guest checkout"],
  ["Adrián Espino", "edge routing"],
  ["Irma Blom", "change owner"],
  ["李 秋", "data grid"],
  ["Νίκη Πέτρου", "static analysis"],
  ["Jovan Pavić", "time series"],
  ["Amir Ben Dan", "read only mode"],
  ["Hugo Puig", "master branch"],
  ["Ганна Шульга", "release pending"],
] as const;

const layouts = [
  (value: string) => JSON.stringify({ debug: value, active: false }),
  (value: string) => JSON.stringify({ job: 36, body: { tag: value, attempt: 2 } }),
  (value: string) => [value, "pending"].map((item, i) => JSON.stringify({ n: i, item })).join("\n"),
  (value: string) => JSON.stringify(["worker", value, "queued"]),
];

export const quotedCases = () => {
  const cases: Case[] = [];
  for (const [index, pair] of examples.entries()) {
    for (const [role, label] of pair.entries()) {
      const values = new Set([
        label.toLowerCase(),
        label.toUpperCase(),
        label.toLowerCase().replaceAll(" ", "  "),
      ]);
      for (const [style, value] of [...values].entries()) {
        for (const [layout, render] of layouts.entries()) {
          const input = render(value);
          const start = input.indexOf(value);
          const gold = role === 0 ? [{ start, end: start + value.length, type: "person" }] : [];
          cases.push({
            id: [index, role, style, layout].join("/"),
            format: "quote-" + layout,
            input,
            gold,
          });
        }
      }
    }
  }
  return cases;
};

const title = (text: string) =>
  text
    .toLowerCase()
    .replace(/ +/g, " ")
    .replace(/\p{L}[\p{L}\p{M}]*/gu, (word) => {
      const first = String.fromCodePoint(word.codePointAt(0)!);
      return first.toUpperCase() + word.slice(first.length);
    });

const isRecord = (line: string) => {
  if (!/^\s*[[{]/.test(line)) return false;
  try {
    JSON.parse(line);
    return true;
  } catch {
    return false;
  }
};

// Counterfactuals can change unrelated predictions. Retain only exact
// whole-value predictions mapped to their original source boundaries.
export const quotedEvidence = async (input: string, infer: Inference) => {
  const evidence: { isolated?: Span; contextual?: Span }[] = [];
  if (
    !/^\s*[[{]/.test(input) ||
    !input
      .split("\n")
      .filter((line) => line.trim())
      .every(isRecord)
  )
    return evidence;
  const literal = /"(\p{L}[\p{L}\p{M}’'-]*(?: +\p{L}[\p{L}\p{M}’'-]*){1,3})"(?=\s*[,}\]])/gu;
  for (const match of input.matchAll(literal)) {
    const text = match[1]!;
    if (text.length > 100 || !/[:,[]\s*$/.test(input.slice(0, match.index))) continue;
    const variant = title(text);
    if (variant === text) continue;
    const start = match.index + 1,
      end = start + text.length;
    const inspect = async (alternative: string, offset: number) => {
      const spans = await infer(alternative);
      const full = spans.find(
        (span) =>
          span.type === "person" && span.start === offset && span.end === offset + variant.length,
      );
      return full ? { ...full, start, end, text } : undefined;
    };
    const isolated = await inspect(variant, 0);
    const contextual = await inspect(input.slice(0, start) + variant + input.slice(end), start);
    evidence.push({ isolated, contextual });
    if (evidence.length === 4) break;
  }
  return evidence;
};
