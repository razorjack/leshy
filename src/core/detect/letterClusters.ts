import type { Span } from "../types.ts";

const segmenter = new Intl.Segmenter("en", { granularity: "grapheme" });

const enclosing = (segments: Intl.Segments, offset: number) => {
  const cluster = segments.containing(offset);
  if (!cluster || cluster.index === offset || !/^\p{L}[\p{L}\p{M}]*$/u.test(cluster.segment))
    return;
  return cluster;
};

const expandable = (span: Span) =>
  span.source === "semantic" &&
  !span.validated &&
  (span.type === "person" || span.type === "org" || span.type === "address");

const propose = (input: string, spans: Span[]) => {
  const segments = segmenter.segment(input);
  const changes = new Map<number, { span: Span; last: number }>();
  for (let index = 0; index < spans.length; index++) {
    const current = spans[index]!;
    if (!expandable(current)) continue;
    const start = enclosing(segments, current.start)?.index ?? current.start;
    if (start < (spans[index - 1]?.end ?? 0)) continue;
    let last = index;
    let end = current.end;
    let score = current.score;
    // Two accepted fragments can end and start within the same cluster.
    // Never consume a different detector or a higher priority span.
    while (true) {
      const cluster = enclosing(segments, end);
      if (!cluster) break;
      end = cluster.index + cluster.segment.length;
      const next = spans[last + 1];
      if (!next || next.start >= end || !expandable(next) || next.detector !== current.detector)
        break;
      last++;
      score = Math.max(score, next.score);
      end = next.end;
    }
    if (end > (spans[last + 1]?.start ?? input.length)) continue;
    if (start === current.start && end === current.end) continue;
    const span = { ...current, start, end, score, text: input.slice(start, end) };
    changes.set(index, { span, last });
    index = last;
  }
  return changes;
};

// Extend accepted predictions before repeats fill the gaps. Doing it before
// filtering can turn a partial prediction before a colon into a field key.
export const completeLetters = (
  input: string,
  spans: Span[],
  allowed: (spans: Span[]) => Span[],
): Span[] => {
  if (!spans.length || !/[\p{M}\p{Lo}\u{10000}-\u{10ffff}]/u.test(input)) return spans;
  const changes = propose(input, spans);
  if (!changes.size) return spans;
  // A preserved range can trim the proposal. Only an untouched object
  // can replace the original fragments without losing coverage.
  const accepted = new Set(allowed(Array.from(changes.values(), (change) => change.span)));
  const output: Span[] = [];
  for (let index = 0; index < spans.length; index++) {
    const change = changes.get(index);
    if (!change || !accepted.has(change.span)) {
      output.push(spans[index]!);
      continue;
    }
    output.push(change.span);
    index = change.last;
  }
  return output;
};
