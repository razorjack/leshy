import type { Prediction } from "../climb/evaluate.ts";

const segmenter = new Intl.Segmenter();

// A normalized span can end inside a grapheme. Keep the whole corresponding
// source grapheme, including any combining marks that disappeared in NFC.
export const projectNfc = (input: string, entries: Prediction[]): Prediction[] => {
  const starts: number[] = [],
    ends: number[] = [];
  let normalized = "";
  for (const { segment, index } of segmenter.segment(input)) {
    const value = segment.normalize("NFC");
    normalized += value;
    for (let i = 0; i < value.length; i++) {
      starts.push(index);
      ends.push(index + segment.length);
    }
  }
  if (normalized !== input.normalize("NFC")) throw new Error("Cannot project normalized offsets");
  return entries.map((hit) => {
    const start = starts[hit.start],
      end = ends[hit.end - 1];
    if (start === undefined || end === undefined || hit.end <= hit.start)
      throw new Error("Invalid normalized range");
    return { ...hit, start, end };
  });
};

export const projectionPlans = (raw: Prediction[], projected: Prediction[]) => {
  const extra = projected.filter(
    (hit) =>
      !raw.some(
        (original) =>
          original.start === hit.start &&
          original.end === hit.end &&
          original.detector === hit.detector,
      ),
  );
  const containing = extra.filter((hit) =>
    raw.some(
      (original) =>
        hit.start <= original.start &&
        hit.end >= original.end &&
        hit.detector === original.detector,
    ),
  );
  return { nfc: projected, union: [...raw, ...extra], containing: [...raw, ...containing] };
};
