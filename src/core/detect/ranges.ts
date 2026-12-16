export interface Range {
  start: number;
  end: number;
}

/**
 * Sorted non-overlapping ranges, queried by binary search. Every stage below
 * asks "does this span hit that set of ranges?" once per span; scanning the set
 * makes resolve() quadratic, and a large paste produces tens of thousands of
 * spans (a 460 KB log took ~30 s before this).
 */
export const sortMerged = (ranges: Range[]): Range[] => {
  const mergedRanges: Range[] = [];
  const sortedRanges = [...ranges].sort((left, right) => left.start - right.start);

  for (const range of sortedRanges) {
    const lastRange = mergedRanges[mergedRanges.length - 1];
    if (lastRange !== undefined && range.start <= lastRange.end) {
      lastRange.end = Math.max(lastRange.end, range.end);
    } else {
      mergedRanges.push({ start: range.start, end: range.end });
    }
  }
  return mergedRanges;
};

/** Index of the first range ending after `pos` — the only one that can hit it. */
const seek = (ranges: Range[], position: number): number => {
  let lower = 0;
  let upper = ranges.length;
  while (lower < upper) {
    const middle = (lower + upper) >> 1;
    if (ranges[middle]!.end <= position) lower = middle + 1;
    else upper = middle;
  }
  return lower;
};

export const intersects = (ranges: Range[], span: Range): boolean => {
  const candidate = ranges[seek(ranges, span.start)];
  return candidate !== undefined && candidate.start < span.end;
};

/** `span` minus every range in `taken`, left to right. */
export const subtract = (taken: Range[], span: Range): Range[] => {
  const uncovered: Range[] = [];
  let cursor = span.start;
  for (let i = seek(taken, span.start); i < taken.length && taken[i]!.start < span.end; i++) {
    const takenRange = taken[i]!;
    if (takenRange.start > cursor) uncovered.push({ start: cursor, end: takenRange.start });
    cursor = Math.max(cursor, takenRange.end);
    if (cursor >= span.end) return uncovered;
  }
  if (cursor < span.end) uncovered.push({ start: cursor, end: span.end });
  return uncovered;
};

/** Insert a range known not to overlap anything already in `taken`. */
export const take = (taken: Range[], range: Range): void => {
  taken.splice(seek(taken, range.start), 0, range);
};
