import type { Span } from "../../src/core/types.ts";
import type { TokenVote } from "./context-votes.ts";
import { modelView } from "./style-projection.ts";

export interface Support {
  minimum: number;
  mass: number;
  overlap: boolean;
  type: "person" | "org" | "both";
}

const title =
  /^(?:[\p{Lu}\p{Lt}\p{Lo}][\p{L}\p{M}’'-]{0,40})(?:[ \t]+[\p{Lu}\p{Lt}\p{Lo}][\p{L}\p{M}’'-]{0,40}){1,3}$/u;
const inside = /[\p{L}\p{M}\p{N}_’'-]/u;

export const supportedSpans = (input: string, raw: Span[], local: Span[], votes: TokenVote[]) => {
  const view = modelView(input);
  const candidates = [];
  for (const item of local) {
    if (item.type !== "person" && item.type !== "org") continue;
    if (
      !title.test(item.text) ||
      inside.test(view.text[item.start - 1] ?? "") ||
      inside.test(view.text[item.end] ?? "")
    )
      continue;
    const span = view.project(item);
    if (span.text !== item.text) continue;
    const overlap = raw.filter((r) => r.start < span.end && r.end > span.start);
    if (
      overlap.some(
        (r) =>
          r.type !== span.type ||
          r.start < span.start ||
          r.end > span.end ||
          (r.start === span.start && r.end === span.end),
      )
    )
      continue;
    let mass = 0;
    for (const [start, end, , , person, org] of votes) {
      if (start >= span.end) break;
      if (end > span.start) mass = Math.max(mass, span.type === "person" ? person : org);
    }
    candidates.push({ span, mass, overlap: overlap.length > 0 });
  }
  return candidates;
};

export const supportedReading = (
  raw: Span[],
  candidates: ReturnType<typeof supportedSpans>,
  rule: Support,
) => {
  const additions = candidates
    .filter(
      (c) =>
        (rule.overlap || !c.overlap) &&
        c.span.score >= rule.minimum &&
        c.mass >= rule.mass &&
        (rule.type === "both" || rule.type === c.span.type),
    )
    .map((c) => c.span);
  return raw.concat(additions);
};

// A bare component label is a poor source of new identities. Count separate
// words with lowercase letters outside the candidate, on this line only.
export const inProse = (input: string, span: Span) => {
  const before = input
    .slice(0, span.start)
    .split(/[\r\n]/)
    .at(-1)!;
  const after = input.slice(span.end).split(/[\r\n]/, 1)[0]!;
  const words = (before + " " + after).match(/[\p{L}\p{M}\p{N}_]+/gu) ?? [];
  return words.filter((word) => /^\p{Lu}?[\p{Ll}\p{M}]{2,}$/u.test(word)).length >= 2;
};

export const organizationReading = (input: string, primary: Span[], local: Span[]) => {
  const candidates = supportedSpans(input, primary, local, []).filter((c) =>
    inProse(input, c.span),
  );
  return supportedReading(primary, candidates, {
    minimum: 0.95,
    mass: 0,
    overlap: false,
    type: "org",
  });
};
