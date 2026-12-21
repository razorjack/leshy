import { isKnownPerson } from "../../src/core/detect/names.ts";
import { hasLegalForm } from "../../src/core/detect/companies.ts";
import type { Span } from "../../src/core/types.ts";
import { unstyled } from "../../src/core/detect/terminal.ts";
import { sortMerged, subtract } from "../../src/core/detect/ranges.ts";

export type Mode = "union" | "extend" | "overlap" | "replace";

export const combine = (
  input: string,
  old: Span[],
  corrected: Span[],
  mode: Mode,
  threshold: number,
) => {
  const candidates = corrected.filter((s) => s.source === "semantic");
  const ranges = sortMerged(old);
  const added: Span[] = [];
  const removed = new Set<Span>();
  for (const candidate of candidates) {
    const hits = old.filter((s) => s.start < candidate.end && s.end > candidate.start);
    if (!hits.length && (mode === "extend" || candidate.score < threshold)) continue;
    if (hits.length && mode === "overlap" && candidate.score < threshold) continue;
    const contains = hits.every(
      (s) =>
        s.source === "semantic" && s.start >= candidate.start && s.end <= candidate.end && !s.name,
    );
    if (contains || (mode === "replace" && hits.every((s) => s.source === "semantic" && !s.name))) {
      hits.forEach((s) => removed.add(s));
      added.push(candidate);
      continue;
    }
    if (mode === "extend") continue;
    for (const range of subtract(ranges, candidate)) {
      const text = input.slice(range.start, range.end);
      if (!/[\p{L}\p{N}]/u.test(unstyled(text))) continue;
      added.push({ ...candidate, ...range, text, name: undefined });
    }
  }
  return [...old.filter((s) => !removed.has(s)), ...added].sort((a, b) => a.start - b.start);
};

export interface Vote {
  start: number;
  end: number;
  score: number;
  technical: boolean;
}

const confirmed = (s: Span, votes: Vote[]) =>
  votes.some((v) => !v.technical && v.start === s.start && v.end === s.end);
export const prune = (spans: Span[], votes: Vote[], floor: number, margin: number) =>
  spans.filter((s) => {
    if (s.source !== "semantic" || s.name || s.validated || s.score >= 0.8) return true;
    const label = votes.find((v) => v.technical && v.start <= s.start && v.end >= s.end);
    if (!label || label.score < floor || label.score < s.score + margin) return true;
    return votes.some((v) => !v.technical && v.start < s.end && v.end > s.start);
  });

export const reinforce = (
  input: string,
  old: Span[],
  projected: Span[],
  votes: Vote[],
  floor: number,
) => {
  const additions = projected.filter(
    (s) => s.source === "semantic" && s.score >= floor && confirmed(s, votes),
  );
  return combine(input, old, additions, "union", floor);
};

// Keep the original result intact unless the visible reading extends
// one unlinked semantic span or contributes a separate complete name.
export const cautiousAddition = (input: string, old: Span[], projected: Span[], votes: Vote[]) => {
  if (unstyled(input) === input) return old;
  const additions = projected.filter((s) => {
    if (s.source !== "semantic" || s.type !== "person" || s.name || s.score < 0.9) return false;
    if (
      !votes.some((v) => !v.technical && v.score >= 0.8 && v.start === s.start && v.end === s.end)
    )
      return false;
    const name = unstyled(s.text);
    if (!/^\p{L}[\p{L}\p{M}’'.-]*(?:[ \t]+\p{L}[\p{L}\p{M}’'.-]*){1,4}$/u.test(name)) return false;
    const hits = old.filter((v) => v.start < s.end && v.end > s.start);
    if (hits.length !== 1) return !hits.length;
    const hit = hits[0]!;
    return (
      hit.source === "semantic" &&
      !hit.name &&
      hit.type === s.type &&
      hit.start >= s.start &&
      hit.end <= s.end &&
      (hit.start !== s.start || hit.end !== s.end)
    );
  });
  return combine(input, old, additions, "union", 0.9);
};

export const cautiousPrune = (old: Span[], votes: Vote[]) =>
  old.filter((s) => {
    if (s.source !== "semantic" || s.validated || s.name || s.score >= 0.7) return true;
    const label = votes.find((v) => v.technical && v.start === s.start && v.end === s.end);
    if (!label || label.score < 0.6 || label.score < s.score + 0.1) return true;
    const text = unstyled(s.text);
    if (!/^[\p{L}\p{M}]+(?:[ -][\p{L}\p{M}]+){1,3}$/u.test(text)) return true;
    if (isKnownPerson(text) || hasLegalForm(text)) return true;
    if (
      old.some((other) => other !== s && (other.name?.of === text || unstyled(other.text) === text))
    )
      return true;
    return votes.some((v) => !v.technical && v.start < s.end && v.end > s.start);
  });
