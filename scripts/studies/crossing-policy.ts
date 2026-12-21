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
export const policies = ["move", "union", "known", "trim", "pipe"] as const;
export type Policy = (typeof policies)[number];

const separator = /^[|│,;:][ \t]*$/u;

export const alternatives = (input: string, old: Span[], original: Span[], aligned: Span[]) => {
  const result = new Map<Policy, Span[]>(policies.map((p) => [p, old.slice()]));
  if (unstyled(input) === input) return result;
  for (const [i, hit] of old.entries()) {
    if (!eligible(hit)) continue;
    const pipe = /^[|│][ \t]+(?=\p{L})/u.exec(hit.text);
    const from = (start: number) => ({ ...hit, start, text: input.slice(start, hit.end) });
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
