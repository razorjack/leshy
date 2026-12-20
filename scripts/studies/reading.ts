import type { Span } from "../../src/core/types.ts";
import { isGivenName } from "../../src/core/generate/givenNames.ts";
import { modelView } from "./style-projection.ts";

export type Support = "any" | "overlap" | "given" | "either";
export interface Reading {
  support: Support;
  minimum: number;
  unconditional?: number;
}

// Boundaries are read from the visible text. Match two to four complete
// words, including caseless scripts. Ignore outer punctuation only.
const namePattern =
  /^[^\p{L}\p{M}\p{N}\r\n]*([\p{L}\p{M}][\p{L}\p{M}’'-]{0,40}(?:[ \t]+[\p{L}\p{M}][\p{L}\p{M}’'-]{0,40}){1,3})[^\p{L}\p{M}\p{N}\r\n]*$/du;
const word = /[\p{L}\p{M}\p{N}_’'-]/u;
const names = (view: ReturnType<typeof modelView>, span: Span) => {
  const match = namePattern.exec(span.text);
  if (!match) return [];
  const [left, right] = match.indices![1]!;
  const start = span.start + left,
    end = span.start + right;
  if (word.test(view.text[start - 1] ?? "") || word.test(view.text[end] ?? "")) return [];
  const parts: Span[] = [];
  for (const token of match[1]!.matchAll(/\S+/gu)) {
    if (/^\p{Ll}/u.test(token[0])) return [];
    const offset = start + token.index;
    const projected = view.project({
      ...span,
      start: offset,
      end: offset + token[0].length,
      text: token[0],
    });
    if (projected.text !== token[0]) return [];
    parts.push(projected);
  }
  return parts;
};

const supported = (parts: Span[], raw: Span[], support: Support) => {
  if (support === "any") return true;
  const given = isGivenName(parts[0]!.text.normalize("NFC"));
  if (support === "given") return given;
  const overlap = raw.some(
    (span) =>
      span.type === "person" && parts.some((p) => span.start <= p.start && span.end >= p.end),
  );
  return overlap || (support === "either" && given);
};

export const supplement = (source: string, raw: Span[], visible: Span[], policy: Reading) => {
  if (!visible.length) return raw;
  const view = modelView(source);

  const extra: Span[] = [];
  for (const span of visible) {
    if (span.type !== "person" || span.score < policy.minimum) continue;
    const parts = names(view, span);
    if (!parts.length) continue;
    if (span.score < (policy.unconditional ?? Infinity) && !supported(parts, raw, policy.support))
      continue;
    // Keep an interior style command outside the submitted fragments.
    // Avoid adding a second prediction for an already covered fragment.
    let pending: Span | undefined;
    for (const part of parts) {
      if (raw.some((s) => s.start <= part.start && s.end >= part.end)) {
        pending = undefined;
        continue;
      }
      if (pending && /^[ \t]+$/.test(source.slice(pending.end, part.start))) {
        pending.end = part.end;
        pending.text = source.slice(pending.start, part.end);
      } else {
        pending = part;
        extra.push(part);
      }
    }
  }
  return extra.length ? raw.concat(extra) : raw;
};
