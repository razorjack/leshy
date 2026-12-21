import { followsStyle } from "../../src/core/detect/terminalStyle.ts";
import { WordSplitter } from "../../src/core/detect/semantic/gliner/processor.ts";
import { condense } from "../../src/core/detect/semantic/repeatedLines.ts";
import { isInterfaceLabel } from "../../src/core/detect/operational.ts";
import { isDisplayName, isKnownPerson } from "../../src/core/detect/names.ts";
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

// A displaced span can cover a prefix outside the corrected name. Keep
// its original mapping and add only uncovered words from the same name.
export const complete = (input: string, old: Span[], corrected: Span[]) => {
  if (unstyled(input) === input) return old;
  const ranges = sortMerged(old);
  const added: Span[] = [];
  for (const s of corrected) {
    if (s.source !== "semantic" || s.name || !["person", "org"].includes(s.type)) continue;
    const hits = old.filter((h) => h.start < s.end && s.start < h.end);
    if (hits.length !== 1) continue;
    const hit = hits[0]!;
    if (hit.type !== s.type || hit.name || hit.source !== "semantic") continue;
    const common = unstyled(input.slice(Math.max(s.start, hit.start), Math.min(s.end, hit.end)));
    if (!/\p{L}/u.test(common)) continue;
    for (const gap of subtract(ranges, s)) {
      const raw = input.slice(gap.start, gap.end);
      const text = raw.trim();
      if (!/^\p{L}[\p{L}\p{M}’'.-]*(?:[ \t]+\p{L}[\p{L}\p{M}’'.-]*)*$/u.test(text)) continue;
      const start = gap.start + raw.indexOf(text);
      const end = start + text.length;
      if (/\p{L}$/u.test(input.slice(0, start)) || /^\p{L}/u.test(input.slice(end))) continue;
      added.push({ ...s, text, start, end });
    }
  }
  // Adjacent inference windows can claim overlapping slices. Keep
  // neither proposal when their new words disagree about ownership.
  const unique = added.filter(
    (a) => !added.some((b) => a !== b && a.start < b.end && b.start < a.end),
  );
  return [...old, ...unique].sort((a, b) => a.start - b.start);
};

const cue =
  /\b(?:action|button|shortcut|command|menu|toolbar|panel|caption|tooltip|toggle|hotkey|checkbox|dropdown|dialog|tab)(?:[-_ ]?(?:text|item|label|caption))?["']?(?:[ \t]*[:=][ \t]*|[ \t]+)["']?$/i;

export const contextualPrune = (input: string, old: Span[], votes: Vote[]) => {
  const kept = new Set(prune(old, votes, 0.5, 0.05));
  return old.filter((s) => {
    if (kept.has(s)) return true;
    const label = votes.find((v) => v.technical && v.start <= s.start && v.end >= s.end)!;
    const text = unstyled(input.slice(label.start, label.end));
    if (!/^[\p{L}\p{M}]+(?:[ -][\p{L}\p{M}]+){1,3}$/u.test(text)) return true;
    if (hasLegalForm(text) || isKnownPerson(text)) return true;
    if (old.some((h) => h !== s && (h.name?.of === text || unstyled(h.text) === unstyled(s.text))))
      return true;
    const prefix = unstyled(input.slice(0, label.start));
    return !cue.test(prefix);
  });
};

// A second interface label must have its own cue on the same line.
// Count only distinct phrases and veto conflicting identity evidence.
export const interfacePair = (input: string, old: Span[], votes: Vote[]) => {
  const kept = new Set(contextualPrune(input, old, votes));
  if (kept.size === old.length) return old;
  const tags = votes.filter(
    (v) =>
      v.technical &&
      v.score >= 0.5 &&
      cue.test(unstyled(input.slice(0, v.start))) &&
      /^[\p{L}\p{M}]+(?:[ -][\p{L}\p{M}]+){1,3}$/u.test(unstyled(input.slice(v.start, v.end))),
  );
  return old.filter((s) => {
    if (kept.has(s)) return true;
    const here = tags.find((v) => v.start <= s.start && v.end >= s.end);
    if (!here) return true;
    const start = input.lastIndexOf("\n", s.start) + 1;
    const newline = input.indexOf("\n", s.end);
    const end = newline === -1 ? input.length : newline;
    if (votes.some((v) => !v.technical && v.start < end && v.end > start)) return true;
    const text = unstyled(input.slice(here.start, here.end)).toLowerCase();
    return !tags.some(
      (v) =>
        v.start >= start &&
        v.end <= end &&
        (v.end <= here.start || v.start >= here.end) &&
        unstyled(input.slice(v.start, v.end)).toLowerCase() !== text,
    );
  });
};

// A single, continuous replacement avoids assigning unrelated fakes
// to the two parts of one name. Keep crossing matches unchanged.
export const extendKnown = (input: string, old: Span[], corrected: Span[]) => {
  if (unstyled(input) === input) return old;
  return old.map((hit) => {
    if (hit.source !== "semantic" || hit.type !== "person" || hit.name || hit.validated) return hit;
    const matches = corrected.filter(
      (s) =>
        s.type === hit.type &&
        s.score === hit.score &&
        s.start <= hit.start &&
        s.end >= hit.end &&
        (s.start !== hit.start || s.end !== hit.end),
    );
    if (matches.length !== 1) return hit;
    const next = matches[0]!;
    if (!isKnownPerson(unstyled(next.text))) return hit;
    if (old.some((h) => h !== hit && h.start < next.end && h.end > next.start)) return hit;
    if (corrected.some((h) => h !== next && h.start < next.end && h.end > next.start)) return hit;
    return next;
  });
};

export const commandPrune = (input: string, old: Span[], votes: Vote[]) => {
  const kept = new Set(contextualPrune(input, old, votes));
  return old.filter(
    (s) =>
      kept.has(s) ||
      !isInterfaceLabel(unstyled(s.text), true) ||
      !votes.some((v) => v.technical && v.start === s.start && v.end === s.end),
  );
};

export const repeatExtension = (input: string, old: Span[], visible: Span[]) => {
  const names = visible.filter(
    (s) =>
      s.type === "person" &&
      !s.name &&
      followsStyle(input, s.start) &&
      input.startsWith("\x1b[", s.end) &&
      isDisplayName(s.text),
  );
  return old.map((hit) => {
    if (hit.type !== "person" || hit.source !== "semantic" || hit.name || hit.validated) return hit;
    const full = names.find((n) => n.start <= hit.start && hit.end <= n.end && n.text !== hit.text);
    if (!full || !names.some((n) => n !== full && n.text === full.text)) return hit;
    if (old.some((h) => h !== hit && h.start < full.end && h.end > full.start)) return hit;
    return full;
  });
};

// On a single unchanged window, each emitted word can supply at most
// one row. ESC alone gives a lower bound on the number of skipped words.
export const tailPrune = (input: string, old: Span[], original: Span[], conservative: boolean) => {
  if (!input.includes("\x1b") || condense(input).text !== input) return old;
  const words = Array.from(new WordSplitter().split(input), ([word, , end]) => ({ word, end }));
  if (words.length > 250) return old;
  const limit = words.length - words.filter(({ word }) => word === "\x1b").length;
  return old.filter((s) => {
    if (s.source !== "semantic" || s.type !== "address" || s.validated || s.name) return true;
    if (conservative && !/^\p{Ll}+\.$/u.test(s.text)) return true;
    return !original.some(
      (h) =>
        h.score === s.score &&
        h.type === s.type &&
        h.start === s.start &&
        h.end === s.end &&
        words.findIndex(({ end }) => end === h.end) >= limit,
    );
  });
};

export const corroborate = (old: Span[], kept: Span[], visible: Span[], votes: Vote[]) => {
  const retained = new Set(kept);
  return old.filter((s) => {
    if (retained.has(s)) return true;
    const overlaps = (h: Vote | Span) => h.start < s.end && h.end > s.start;
    if (visible.some(overlaps) || votes.some((v) => !v.technical && overlaps(v))) return true;
    return !votes.some((v) => v.technical && overlaps(v));
  });
};
