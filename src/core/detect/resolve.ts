import { completeLetters } from "./letterClusters.ts";
import { joinDeclaredNames } from "./declaredNames.ts";
import { bareCompanies, completeCompanies } from "./completeCompanies.ts";
import type { Detector, PreserveRule, Span } from "../types.ts";
import { TIER } from "../types.ts";
import { scanKeyValues, type KeyValue } from "./keyContext.ts";
import { isProcessActor, isProcessLabel, isRoleField, isServiceLabel } from "./operational.ts";
import { completePersonField } from "./fieldValue.ts";
import { isDisplayName, nameVariants } from "./names.ts";
import { findVariants, linkReferences, localContacts, uncasedReferences } from "./variants.ts";
import { intersects, sortMerged, subtract, take, type Range } from "./ranges.ts";
import { dropWeakGuesses, filterSemantic, separateParties } from "./semanticNoise.ts";
import { nameTokens, normalise } from "../generate/derive.ts";
import { isGivenName } from "../generate/givenNames.ts";

const SOURCE_TIER = {
  structural: TIER.STRUCTURAL,
  "key-context": TIER.KEY_CONTEXT,
  semantic: TIER.SEMANTIC,
} as const;

export const spanTier = (span: Span): number =>
  span.validated ? TIER.VALIDATED : SOURCE_TIER[span.source];

/**
 * Merge same-type spans that describe one entity, in two shapes:
 *
 *  - **overlapping**: two detectors found the same value at different extents
 *    (a structural email inside the key-context span for the whole value).
 *    Without this the shorter, higher-tier span wins and the remainder is
 *    emitted as a second span of the same type — a value like
 *    `"email": "foo@bar.com/extra"` would produce two fake emails spliced
 *    together.
 *  - **adjacent across short glue** (whitespace, digits, punctuation), limited
 *    to address/person/org: models return street / building / city as separate
 *    fragments, and a partial replacement would leak the remainder.
 *
 * The merged span spans the union and keeps the identity of its highest-tier
 * constituent, unless that constituent is validated: a checksum proves the
 * extent, so `"pesel": "44051401359 (old)"` keeps `(old)` outside the span.
 */
const GLUE = /^[ \t\u00a0\d,/.·-]{0,6}$/;
const FRAGMENTED = new Set(["address", "person", "org"]);

const merge = (previous: Span, current: Span, input: string): Span => {
  const winner = spanTier(current) > spanTier(previous) ? current : previous;
  const start = winner.validated ? winner.start : previous.start;
  const end = winner.validated ? winner.end : Math.max(previous.end, current.end);
  return {
    start,
    end,
    text: input.slice(start, end),
    type: previous.type,
    detector: winner.detector,
    source: winner.source,
    score: Math.max(previous.score, current.score),
    validated: winner.validated,
  };
};

const mergeAdjacent = (spans: Span[], input: string): Span[] => {
  const mergedSpans: Span[] = [];
  const sortedSpans = [...spans].sort((left, right) => left.start - right.start);

  for (const span of sortedSpans) {
    const previous = mergedSpans[mergedSpans.length - 1];
    // Sorted by start, so previous.start <= span.start: overlap reduces to this.
    const overlapping = previous !== undefined && span.start < previous.end;
    const glued =
      previous !== undefined &&
      FRAGMENTED.has(span.type) &&
      span.start >= previous.end &&
      GLUE.test(input.slice(previous.end, span.start)) &&
      !separateParties(previous, span, input.slice(previous.end, span.start));

    if (
      previous &&
      overlapping &&
      previous.type === span.type &&
      (previous.validated || span.validated)
    ) {
      const validated = previous.validated ? previous : span;
      const envelope = previous.validated ? span : previous;
      const before = input.slice(envelope.start, validated.start);
      const after = input.slice(validated.end, envelope.end);
      if (/\d{4}/.test(before + after)) {
        mergedSpans.push(span);
        continue;
      }
    }
    if (previous !== undefined && previous.type === span.type && (overlapping || glued)) {
      mergedSpans[mergedSpans.length - 1] = merge(previous, span, input);
    } else {
      mergedSpans.push(span);
    }
  }
  return mergedSpans;
};

/** Value ranges under keys a preserve rule names (optionally shape-checked). */
const preservedRanges = (
  preserveRules: PreserveRule[],
  keyValues: KeyValue[],
  input: string,
): Range[] => {
  const ranges: Range[] = [];
  for (const rule of preserveRules) {
    if (!rule.keys) continue;
    for (const keyValue of keyValues) {
      const keyMatches = rule.keys.test(keyValue.label ?? keyValue.key);
      const valueMatches = !rule.match || rule.match.test(keyValue.value);
      if (!keyMatches || !valueMatches) continue;
      // The unquoted scanner ends at the first space in user_id=202 555 0183.
      if (
        rule.id === "db-ids" &&
        !keyValue.quoted &&
        /^[ \u00a0]+\d/.test(input.slice(keyValue.valueEnd, keyValue.valueEnd + 10))
      )
        continue;
      ranges.push({ start: keyValue.valueStart, end: keyValue.valueEnd });
    }
  }
  return sortMerged(ranges);
};

/**
 * Regions no span may touch, whatever its tier:
 *
 *  - Fake-namespace values (Leshy's own output) are protected whole, so a
 *    re-scrub is a no-op even when the model tags a fragment of a fake (a fake
 *    email's local part reads as a person/org). This makes idempotence hold
 *    (adr/0002).
 *  - Values the user pointed at and said "keep" outrank every tier, checksum
 *    included: the decision was made looking at this very output. No fragment
 *    of a kept value is scrubbed by another detector.
 */
const protectedRegions = (
  spans: Span[],
  preserveRules: PreserveRule[],
  keep: string[],
): Range[] => {
  const keptValues = new Set(keep);
  const people = new Set(
    spans
      .filter((span) => span.type === "person" && span.source === "key-context")
      .map((span) => span.text.toLowerCase()),
  );
  // A model prediction for the domain cannot protect a fragment of a mailbox.
  const mailboxes = sortMerged(
    spans.filter((span) => span.type === "email" && span.source === "structural"),
  );
  const isFake = (span: Span): boolean => {
    if (!preserveRules.some((rule) => rule.isFake?.(span.text))) return false;
    if (span.type !== "email") return !intersects(mailboxes, span);
    const local = span.text.split("@")[0]!;
    if (/@[a-z0-9]+-[a-z0-9-]+\.example$/i.test(span.text)) return true;
    const linkedName = nameTokens(local)?.join(" ");
    return !linkedName || !people.has(linkedName);
  };
  return sortMerged(spans.filter((span) => isFake(span) || keptValues.has(span.text)));
};

const trimProtected = (regions: Range[], spans: Span[], input: string): Span[] => {
  const visible: Span[] = [];
  for (const span of spans) {
    if (!intersects(regions, span)) {
      visible.push(span);
      continue;
    }
    for (const range of subtract(regions, span)) {
      let { start, end } = range;
      if (span.type === "person" || span.type === "org" || span.type === "address") {
        while (start < end && /[\s,;()]/.test(input[start]!)) start++;
        while (start < end && /[\s,;()]/.test(input[end - 1]!)) end--;
      }
      if (start < end) visible.push({ ...span, start, end, text: input.slice(start, end) });
    }
  }
  return visible;
};

const outside = (regions: Range[], spans: Span[]): Span[] =>
  spans.filter((span) => !intersects(regions, span));

/** Preserve rules beat everything below TIER.VALIDATED. */
const applyPreserve = (
  spans: Span[],
  preserveRules: PreserveRule[],
  keyValues: KeyValue[],
  input: string,
): Span[] => {
  const keyRegions = preservedRanges(preserveRules, keyValues, input);
  const shapeRules = preserveRules.filter((rule) => !rule.keys && rule.match);

  const validated = spans.filter((span) => spanTier(span) >= TIER.VALIDATED);
  const candidates = spans.filter(
    (span) =>
      spanTier(span) < TIER.VALIDATED && !shapeRules.some((rule) => rule.match?.test(span.text)),
  );
  return [...validated, ...trimProtected(keyRegions, candidates, input)];
};

/**
 * The parts of `span` that `taken` does not cover yet, claimed into `taken`.
 * A remainder with no letter or digit in it is not worth a fake.
 */
const claimUncovered = (span: Span, taken: Range[], input: string): Span[] => {
  const claimed: Span[] = [];
  for (const remainder of subtract(taken, span)) {
    const text = input.slice(remainder.start, remainder.end);
    if (!/[\p{L}\p{N}]/u.test(text)) continue;
    claimed.push({ ...span, start: remainder.start, end: remainder.end, text });
    take(taken, remainder);
  }
  return claimed;
};

/**
 * Settle overlaps by tier, then length, then declaration order; a loser is
 * trimmed to its uncovered remainder, never dropped, so coverage never shrinks.
 */
const settleOverlaps = (spans: Span[], detectors: Detector[], input: string): Span[] => {
  const detectorOrder = new Map(detectors.map((detector, index) => [detector.id, index]));
  const detectorRank = (span: Span): number => detectorOrder.get(span.detector) ?? detectors.length;
  const sorted = [...spans].sort(
    (left, right) =>
      spanTier(right) - spanTier(left) ||
      right.end - right.start - (left.end - left.start) ||
      detectorRank(left) - detectorRank(right) ||
      left.start - right.start,
  );
  const chosen: Span[] = [];
  const taken: Range[] = [];

  for (const span of sorted) {
    chosen.push(...claimUncovered(span, taken, input));
  }
  return chosen.sort((left, right) => left.start - right.start);
};

/**
 * These types are found through context: a key that names the field, or the
 * model reading the sentence. A repeat without that context is missed, so
 * `"name": "Maya Bennett"` is scrubbed while `"note": "Maya Bennett called"`
 * may leak. Structural types match by shape everywhere already, and numeric
 * components such as postcodes are too generic to follow out of their field.
 */
const REPEATABLE = new Set(["person", "username", "org", "address", "street", "city"]);
const MIN_REPEAT_LENGTH = 3;
const WORD = /[\p{L}\p{N}_]+/gu;

// Callers pass two code units, so a letter outside the BMP still counts.
const endsInWord = (text: string): boolean => /[\p{L}\p{N}_]$/u.test(text);
const startsWithWord = (text: string): boolean => /^[\p{L}\p{N}_]/u.test(text);

/** Start offsets of every word in `input`, keyed by the word. */
const indexWords = (input: string): Map<string, number[]> => {
  const wordStarts = new Map<string, number[]>();
  for (const match of input.matchAll(WORD)) {
    const starts = wordStarts.get(match[0]);
    if (starts) starts.push(match.index);
    else wordStarts.set(match[0], [match.index]);
  }
  return wordStarts;
};

const distinctValues = (spans: Span[]): Span[] => [
  ...new Map(spans.map((span) => [`${span.type}\0${span.text}`, span])).values(),
];

const CERTAIN = 0.85;

/**
 * One doubtful guess on an ordinary word such as `warehouse` would otherwise
 * spread to every place the word occurs.
 */
const isUncertainWord = (span: Span): boolean =>
  span.source === "semantic" &&
  span.score < CERTAIN &&
  /^\p{Ll}+$/u.test(span.text) &&
  !isGivenName(span.text);

// Tokens identified by a key or header can recur as unlabelled
// values. Include the full syntax of Git object IDs, even if a
// credential happens to consist entirely of hex letters or digits.
const isCredentialSeed = ({ type, text }: Span) => {
  if (type !== "secret" && type !== "api-key") return false;
  if (/^[a-f\d]{7,64}$/i.test(text)) return true;
  return /^[a-z\d_-]{16,256}$/i.test(text) && /[a-z]/i.test(text) && /\d/.test(text);
};

/** One span per distinct value worth following, the first occurrence kept. */
const repeatSeeds = (spans: Span[]): Span[] => {
  const seedsByText = new Map<string, Span>();
  for (const span of spans) {
    if (span.text.length < MIN_REPEAT_LENGTH || seedsByText.has(span.text)) continue;
    if (isUncertainWord(span)) continue;
    if (isCredentialSeed(span)) {
      seedsByText.set(span.text, span);
      continue;
    }
    if (span.type === "identifier" && span.text.length >= 6 && /\d/.test(span.text)) {
      seedsByText.set(span.text, span);
      continue;
    }
    const numeric = /^(phone|ssn|dob|iban|credit-card|pesel|steuer-id|account)$/.test(span.type);
    if (numeric && span.text.replace(/\D/g, "").length >= 7) {
      seedsByText.set(span.text, span);
      continue;
    }
    // `db-prod` is an ordinary word elsewhere, a dotted name is not.
    if (span.type === "hostname" && span.text.includes(".")) {
      seedsByText.set(span.text, span);
      continue;
    }
    if (!REPEATABLE.has(span.type) || !/\p{L}/u.test(span.text)) continue;
    seedsByText.set(span.text, span);
  }
  return [...seedsByText.values()];
};

/**
 * Whole-word, case-sensitive occurrences of `text`, key positions included: a
 * chat line `"Maya Bennett: thanks"` reads as a key. Candidates come from the
 * positions of the text's first word, so each value costs the number of times
 * that word occurs instead of a scan of the input.
 */
const occurrencesOf = (text: string, input: string, wordStarts: Map<string, number[]>): Range[] => {
  const firstWord = text.match(/[\p{L}\p{N}_]+/u);
  if (!firstWord) return [];

  const occurrences: Range[] = [];
  for (const wordStart of wordStarts.get(firstWord[0]) ?? []) {
    const start = wordStart - firstWord.index!;
    const end = start + text.length;
    if (start < 0 || !input.startsWith(text, start)) continue;
    if (endsInWord(input.slice(Math.max(0, start - 2), start))) continue;
    if (startsWithWord(input.slice(end, end + 2))) continue;
    occurrences.push({ start, end });
  }
  return occurrences;
};

const protectCompanies = (
  input: string,
  spans: Span[],
  keep: string[],
  protectedRanges: Range[],
) => {
  if (!keep.length || !spans.length) return protectedRanges;
  const kept = spans.filter((span) => keep.includes(span.text));
  if (!kept.length) return protectedRanges;
  const words = indexWords(input);
  const ranges = kept.flatMap((span) => occurrencesOf(span.text, input, words));
  return sortMerged([...protectedRanges, ...ranges]);
};

/**
 * Repeats of resolved values. A kept value is spared wherever it occurs, not
 * only where a detector found it: a repeat of `Bennett` must not rewrite part
 * of a "Maya Bennett" the user chose to keep.
 */
const findRepeats = (
  spans: Span[],
  input: string,
  context: { keep: string[]; processEnds: Set<number>; companies: Span[] },
) => {
  const { keep, processEnds, companies } = context;
  const references = uncasedReferences(input, spans);
  const seeds = repeatSeeds(spans);
  const variants = findVariants(
    input,
    distinctValues(spans).filter((span) => !isUncertainWord(span)),
    processEnds,
  );
  if (!seeds.length && !variants.length && !references.length && !companies.length)
    return { references, repeats: [], businesses: [] };

  const wordStarts = indexWords(input);
  const keptRanges = sortMerged(keep.flatMap((text) => occurrencesOf(text, input, wordStarts)));
  const occurrences = (seed: Span) =>
    occurrencesOf(seed.text, input, wordStarts).map((range) => ({ ...seed, ...range }));
  const repeats = seeds.flatMap(occurrences);
  const matches = [...references, ...repeats, ...nameVariants(input, seeds), ...variants];
  const businesses = outside(keptRanges, companies.flatMap(occurrences));
  return { references, repeats: outside(keptRanges, matches), businesses };
};

/**
 * Adds the uncovered parts of `repeats` to the settled spans. A repeat never
 * displaces a span chosen from detector output; the longest repeat wins when
 * two of them overlap.
 */
const fillGaps = (settledSpans: Span[], repeats: Span[], input: string): Span[] => {
  const taken = sortMerged(settledSpans);
  const longestFirst = [...repeats].sort(
    (left, right) => right.text.length - left.text.length || left.start - right.start,
  );
  const added = longestFirst.flatMap((span) => claimUncovered(span, taken, input));
  return [...settledSpans, ...added].sort((left, right) => left.start - right.start);
};

// Check both a repeated value and its occurrence inside a longer
// identity, e.g. "Archive Worker Ltd" or "archive.worker@example.test".
const independentNames = (spans: Span[], services: Set<Span>) => {
  const names = new Set<string>();
  for (const span of spans) {
    if (services.has(span)) continue;
    const text = normalise(span.text, "person");
    names.add(text);
    const words = text.match(/[a-z]+/g);
    if (!words) continue;
    for (const word of words) names.add(word);
    for (let i = 1; i < words.length; i++) names.add(words[i - 1] + " " + words[i]);
  }
  return names;
};

const serviceRoles = (input: string, fields: KeyValue[]) => {
  const processEnds = new Set<number>();
  const roles = new Map<number, number>();
  for (const entry of fields) {
    if (!isRoleField(entry.key)) continue;
    const pair = completePersonField(input, entry);
    if (isProcessLabel(pair.value)) processEnds.add(pair.valueEnd);
    if (isServiceLabel(pair.value)) roles.set(pair.valueStart, pair.valueEnd);
  }

  return { roles, processEnds };
};

// A weak role label can still corroborate a name elsewhere in the record.
// Filter only the original field after resolving repeats and inflections.
const filterServices = (input: string, spans: Span[], roles: Map<number, number>): Span[] => {
  const services = new Set(
    spans.filter((span) => {
      if (span.validated) return false;
      if (
        span.source === "key-context" &&
        span.detector === "person" &&
        roles.get(span.start) === span.end
      )
        return true;
      if (!["org", "person", "speaker", "stated-person"].includes(span.detector)) return false;
      return isProcessActor(input, span);
    }),
  );
  if (!services.size) return spans;
  const otherValues = independentNames(spans, services);
  return spans.filter(
    (span) => !services.has(span) || otherValues.has(normalise(span.text, "person")),
  );
};

// Equals signs can frame a heading or underline it on the next line.
// Keep the assignment guard for single words and for partial matches.
const declaredHeading = (input: string, span: Span) => {
  if (span.type !== "person" || span.source !== "key-context" || !isDisplayName(span.text))
    return false;
  const suffix = input.slice(span.end).match(/^[ \t]*(\r?\n[ \t]*)?={2,}[ \t]*(?=\r?\n|$)/);
  if (!suffix) return false;
  const start = input.lastIndexOf("\n", span.start - 1) + 1;
  const prefix = input.slice(start, span.start);
  return suffix[1] ? /^[ \t]*$/.test(prefix) : /^[ \t]*={2,}[ \t]*$/.test(prefix);
};

/**
 * Turns raw detector output into a non-overlapping, precedence-resolved span
 * list. Return protected ranges and fields for the terminal text pass.
 */
export const resolve = (
  detectedSpans: Span[],
  input: string,
  detectors: Detector[],
  preserve: PreserveRule[],
  scannedKeyValues?: KeyValue[],
  keep: string[] = [],
  recordSyntax: Range[] = [],
) => {
  const keyValues = scannedKeyValues ?? scanKeyValues(input);
  const preserveRules = preserve.filter((rule) => rule.enabled);
  const spansFrom = (source: Span["source"]): Span[] =>
    detectedSpans.filter((span) => span.source === source);

  const structuralSpans = spansFrom("structural");
  const keySpans = spansFrom("key-context");
  const semanticSpans = filterSemantic(spansFrom("semantic"), structuralSpans, detectors, {
    input,
    recordSyntax,
    keyValues,
  });

  const keyed = new Map(keySpans.map((span) => [span.text, span]));
  const consistent = semanticSpans.map((span) => {
    const seed = keyed.get(span.text);
    if (!seed) return span;
    return { ...span, type: seed.type, detector: seed.detector };
  });
  const candidates = [...structuralSpans, ...keySpans, ...consistent];
  const companies = bareCompanies(input, keySpans);
  const protectedRanges = protectCompanies(
    input,
    companies,
    keep,
    protectedRegions(candidates, preserveRules, keep),
  );
  const visibleCandidates = trimProtected(protectedRanges, candidates, input);
  const mergedSpans = dropWeakGuesses(mergeAdjacent(visibleCandidates, input), input, detectors);
  const allowed = (spans: Span[]): Span[] =>
    applyPreserve(trimProtected(protectedRanges, spans, input), preserveRules, keyValues, input);

  const settledSpans = settleOverlaps(allowed(mergedSpans), detectors, input);
  const { roles, processEnds } = serviceRoles(input, keyValues);
  const { references, repeats, businesses } = findRepeats(settledSpans, input, {
    keep,
    processEnds,
    companies,
  });
  const eligible = (span: Span) => {
    if (span.type === "dob" && /^[T ]\d\d:/.test(input.slice(span.end, span.end + 4))) return false;
    const next = input.slice(span.end, span.end + 10);
    if (/^\s*=/.test(next)) return declaredHeading(input, span);
    if (!/^["']\s*[:=]/.test(next)) return true;
    return /:\s*\d/.test(next) && !/^(?:name|user|city|username|company|address)$/i.test(span.text);
  };
  const enabled = new Set(
    detectors.filter((detector) => detector.enabled).map((detector) => detector.id),
  );
  const repeatSpans = allowed(
    repeats.filter((span) => enabled.has(span.detector) && eligible(span)),
  );

  const completed = completeLetters(input, settledSpans, allowed);
  const filled = fillGaps(completed, repeatSpans, input);
  // Reserve kept clusters through gap filling, even inside a longer word.
  const values = new Set(keep);
  const kept =
    values.size && completed !== settledSpans
      ? completed.filter((span) => values.has(span.text))
      : [];
  const spans = filterServices(input, kept.length ? outside(kept, filled) : filled, roles);
  const ranges = kept.length ? sortMerged([...protectedRanges, ...kept]) : protectedRanges;
  const linked = localContacts(input, linkReferences(spans, references), settledSpans, repeatSpans);
  const joined = joinDeclaredNames(input, linked, repeatSpans, settledSpans);
  if (!businesses.length) return { spans: joined, protectedRanges: ranges, fields: keyValues };
  const intact = new Set(allowed(businesses.filter(eligible)));
  const extended = completeCompanies(
    joined,
    businesses.filter((span) => intact.has(span)),
  );
  return { spans: extended, protectedRanges: ranges, fields: keyValues };
};

// A selection is an explicit correction even if a preserve rule matched.
// Keep every part of an automatic match outside the selection covered too.
export const applySelections = (input: string, spans: Span[], selections: string[]): Span[] => {
  if (!selections.length) return spans;
  const matches: Range[] = [];
  for (const selection of selections) {
    if (!selection.trim()) continue;
    let start = input.indexOf(selection);
    while (start >= 0) {
      matches.push({ start, end: start + selection.length });
      start = input.indexOf(selection, start + 1);
    }
  }
  const ranges = sortMerged(matches);
  const manual = ranges.map(
    ({ start, end }): Span => ({
      start,
      end,
      text: input.slice(start, end),
      type: "manual",
      detector: "manual",
      source: "structural",
      score: 1,
    }),
  );
  const remaining = trimProtected(ranges, spans, input).filter((span) =>
    /[\p{L}\p{N}]/u.test(span.text),
  );
  return [...manual, ...remaining].sort((left, right) => left.start - right.start);
};
