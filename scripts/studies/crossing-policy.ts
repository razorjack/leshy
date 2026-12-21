import { nameTokens, normalise } from "../../src/core/generate/derive.ts";
import type { Span } from "../../src/core/types.ts";
import { isKnownPerson } from "../../src/core/detect/names.ts";
import { unstyled } from "../../src/core/detect/terminal.ts";

type Range = Pick<Span, "start" | "end">;
export const crosses = (left: Range, right: Range) =>
  left.start < right.start && right.start < left.end && left.end < right.end;
const overlaps = (a: Range, b: Range) => a.start < b.end && a.end > b.start;
export const sameHit = (a: Span, b: Span) =>
  a.start === b.start &&
  a.end === b.end &&
  a.type === b.type &&
  a.score === b.score &&
  a.detector === b.detector;
const eligible = (s: Span) =>
  s.source === "semantic" && s.type === "person" && !s.name && !s.validated;
export const policies = ["move", "union", "known", "trim", "pipe", "guarded", "display"] as const;
export type Policy = (typeof policies)[number];

const separator = /^[|│,;:][ \t]*$/u;

// A differently punctuated hit may compete for the same generated name.
// Leave that group alone even if this particular spelling occurs only once.
const isolatedWords = (spans: Span[]) => {
  const owners = new Map<string, Set<string>>();
  for (const span of spans) {
    if (span.type !== "person") continue;
    const text = unstyled(span.text);
    const tokens = nameTokens(span.name?.of ?? text);
    for (const token of tokens ?? []) {
      const group = owners.get(token) ?? new Set<string>();
      group.add(normalise(text, "person"));
      owners.set(token, group);
    }
  }
  return (span: Span) => {
    const match = /^[|│,;:][ \t]+(\p{L}[\p{L}\p{M}]*)$/u.exec(span.text);
    if (!match) return;
    const word = match[1]!;
    if (owners.get(normalise(word, "person"))?.size === 1) return word;
  };
};

export const alternatives = (input: string, old: Span[], original: Span[], aligned: Span[]) => {
  const result = new Map<Policy, Span[]>(policies.map((p) => [p, old.slice()]));
  if (unstyled(input) === input) return result;
  const isolated = isolatedWords(old);
  for (const [i, hit] of old.entries()) {
    if (!eligible(hit)) continue;
    const pipe = /^[|│][ \t]+(?=\p{L})/u.exec(hit.text);
    const from = (start: number) => ({ ...hit, start, text: input.slice(start, hit.end) });
    const prefix = /^[|│,;:][ \t]+(?=\p{L})/u.exec(hit.text);
    if (prefix) result.get("display")![i] = from(hit.start + prefix[0].length);
    const word = isolated(hit);
    if (word) result.get("guarded")![i] = from(hit.end - word.length);
    if (pipe) result.get("pipe")![i] = from(hit.start + pipe[0].length);
    if (!original.some((s) => sameHit(s, hit))) continue;
    const matches = aligned.filter(
      (s) => crosses(hit, s) && s.score === hit.score && s.detector === hit.detector && eligible(s),
    );
    const target = matches[0];
    if (matches.length !== 1 || !target) continue;
    if (
      old.some((s) => s !== hit && overlaps(s, target)) ||
      aligned.some((s) => s !== target && overlaps(s, target))
    )
      continue;
    if (/[\r\n]/.test(input.slice(hit.start, target.end))) continue;
    result.get("move")![i] = target;
    result.get("union")![i] = { ...hit, end: target.end, text: input.slice(hit.start, target.end) };
    if (!separator.test(input.slice(hit.start, target.start))) continue;
    result.get("trim")![i] = from(target.start);
    if (isKnownPerson(unstyled(target.text))) result.get("known")![i] = target;
  }
  return result;
};
