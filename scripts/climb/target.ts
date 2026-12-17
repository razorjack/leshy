import { resolveConfig } from "../../src/core/config.ts";
import { isEverydayWord } from "../../src/core/detect/everydayWords.ts";
import { isGivenName } from "../../src/core/generate/givenNames.ts";
import type { Span } from "../../src/core/types.ts";
import type { Model } from "./predict.ts";

// Nym can label several values as one company. Keep grouping
// punctuation and free-standing slashes outside the replacement ranges.
const separateValues = (span: Span): Span[] => {
  if (span.type !== "org" && span.type !== "person") return [span];
  const values: Span[] = [];
  let cursor = 0;
  const append = (end: number) => {
    const raw = span.text.slice(cursor, end);
    const text = raw.trim();
    if (!text) return;
    const start = span.start + cursor + raw.indexOf(text);
    values.push({ ...span, start, end: start + text.length, text });
  };
  for (const match of span.text.matchAll(/[()]|(?<!\S)\/(?=\s|$)/g)) {
    append(match.index);
    cursor = match.index + 1;
  }
  if (!cursor) return [span];
  append(span.text.length);
  return values.some((value) => !/\p{L}/u.test(value.text)) ? [span] : values;
};

// Speaker labels are often classified as field keys. Extend the single-name
// rule only for plausible turns with an unambiguous given name.
const fullSpeakers = (input: string) => {
  const turns =
    /(?:^|["'])[ \t]*(?:\p{Extended_Pictographic}\uFE0F?[ \t]+)?(\[?\d{1,2}:\d\d(?::\d\d)?\]?[ \t]+)?((\p{L}[\p{L}\p{M}'’-]{1,30})(?:[ \t]+\p{L}[\p{L}\p{M}'’-]{1,40}){1,2}):[ \t]+(?=\S)/dgmu;
  const matches = [];
  for (const turn of input.matchAll(turns)) {
    const [clock, text, given] = turn.slice(1);
    const message = turn.index + turn[0].length;
    if (!clock && !/^[^\r\n]{1,200}[!?](?:\s|["']|$)/u.test(input.slice(message, message + 202)))
      continue;
    const first = given!.normalize("NFC");
    if (isEverydayWord(first) || !isGivenName(first)) continue;
    const [start, end] = turn.indices![2]!;
    matches.push({ start, end, text: text! });
  }
  return matches;
};

// Candidate policy runs after the cache. Use the desktop defaults for GLiNER
// and the edition-one score floor for the experimental Nym adapters.
export const policy = (model: Model) => {
  const config =
    model === "nym-small" ? resolveConfig({ semantic: { threshold: 0.15 } }) : resolveConfig();
  if (model === "nym-small") {
    config.detectors = config.detectors.map((detector) => {
      if (detector.kind !== "custom" || detector.id !== "speaker") return detector;
      return {
        ...detector,
        heuristic: true,
        match: (input: string) => [...detector.match(input), ...fullSpeakers(input)],
      };
    });
  }
  const enabled = config.detectors.filter(
    (detector) => detector.kind === "semantic" && detector.enabled,
  );
  const thresholds = new Map(
    enabled.map((detector) => {
      let threshold = 0.15;
      if (model === "gliner-x-small" && detector.kind === "semantic") {
        threshold = detector.threshold ?? config.semantic.threshold;
        if (threshold < 0.15) throw new Error("Requested cutoff below cached GLiNER floor");
      }
      return [detector.id, threshold];
    }),
  );
  return {
    config,
    filter: (spans: Span[]) => {
      const accepted = spans.filter(
        (span) => span.score >= (thresholds.get(span.detector) ?? Infinity),
      );
      return model === "nym-small" ? accepted.flatMap(separateValues) : accepted;
    },
  };
};
