import type { Span } from "../types.ts";
import { sortMerged, type Range } from "./ranges.ts";
import { servicePairs } from "./servicePairs.ts";
import { statusHeadings } from "./statusMessages.ts";

type Label = Range & { value: string };

// A label can be a trading name repeated elsewhere with a
// legal suffix. Look for its words outside all matching labels,
// independently of whether a detector covered the second occurrence.
const labelsWithoutOtherUses = (input: string, ranges: Label[]) => {
  const labels = new Set(ranges.map((range) => range.value));
  const starts = new Set(ranges.map((range) => range.value.split(" ")[0]!));
  let position = 0;
  const rest = [];
  for (const range of ranges) {
    rest.push(input.slice(position, range.start));
    position = range.end;
  }
  rest.push(input.slice(position));
  const words =
    rest
      .join(" ")
      .normalize("NFC")
      .toLowerCase()
      .match(/[\p{L}\p{M}]+/gu) ?? [];
  for (const [index, word] of words.entries()) {
    if (!starts.has(word)) continue;
    labels.delete(word);
    let phrase = word;
    for (let i = index + 1; i < words.length && i < index + 5; i++) {
      phrase += " " + words[i];
      labels.delete(phrase);
    }
  }
  return labels;
};

// Check only whole detections after repeats. A name inside a label
// can be the only evidence for a second occurrence outside the label.
const filterLabels = (input: string, spans: Span[], ranges: Label[], detectors: Set<string>) => {
  if (!ranges.length) return spans;
  const labels = labelsWithoutOtherUses(input, ranges);
  let index = 0;
  return spans.filter((span) => {
    if (span.validated || (span.source !== "semantic" && !detectors.has(span.detector)))
      return true;
    while (index < ranges.length && ranges[index]!.end <= span.start) index++;
    const range = ranges[index];
    return !range || span.start < range.start || span.end > range.end || !labels.has(range.value);
  });
};

const SPEAKERS = new Set(["speaker", "stated-person"]);
const LITERALS = new Set(["person"]);

export const filterControlLabels = (input: string, spans: Span[], captions: Range[]) => {
  if (!spans.length) return spans;
  const headings = input.includes(":") ? statusHeadings(input) : [];
  const remaining = filterLabels(input, spans, headings, SPEAKERS);
  const pairs = servicePairs(input);
  if (!captions.length && !pairs.length) return remaining;
  const cells = sortMerged([...captions, ...pairs]).map(({ start, end }) => ({
    start,
    end,
    value: input
      .slice(start, end)
      .toLowerCase()
      .replace(/[ \t&-]+/g, " "),
  }));
  return filterLabels(input, remaining, cells, LITERALS);
};
