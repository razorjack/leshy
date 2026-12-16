import type { Example, Gold } from "./corpus.ts";

export const counts = () => ({
  documents: 0,
  negatives: 0,
  falseAlarms: 0,
  leaking: 0,
  full: 0,
  partial: 0,
  missed: 0,
  exact: 0,
  sensitive: 0,
  exposed: 0,
  clean: 0,
  excess: 0,
});
type Counts = ReturnType<typeof counts>;
type Breakdown = Record<string, Counts>;

const add = (total: Counts, sample: Counts) => {
  for (const key of Object.keys(total) as (keyof Counts)[]) total[key] += sample[key];
};

const coverage = (length: number, spans: Gold[]) => {
  const mask = new Uint8Array(length);
  for (const { start, end } of spans) {
    if (start < 0 || end > length || start >= end) throw new RangeError("Invalid span");
    mask.fill(1, start, end);
  }
  return mask;
};

const entityCounts = (gold: Gold, predictions: Gold[], mask: Uint8Array) => {
  const score = counts();
  score.sensitive = gold.end - gold.start;
  const covered = mask.subarray(gold.start, gold.end).reduce((sum, hit) => sum + hit, 0);
  score.exposed = score.sensitive - covered;
  if (!covered) score.missed++;
  else if (score.exposed) score.partial++;
  else score.full++;
  if (
    predictions.some(
      (span) => span.type === gold.type && span.start === gold.start && span.end === gold.end,
    )
  )
    score.exact++;
  return score;
};

export const report = () => ({
  overall: counts(),
  locale: {} as Breakdown,
  format: {} as Breakdown,
  entity: {} as Breakdown,
});

export const record = (
  summary: ReturnType<typeof report>,
  example: Example,
  predictions: Gold[],
) => {
  const mask = coverage(example.input.length, predictions);
  const score = counts();
  for (const gold of example.gold) {
    const occurrence = entityCounts(gold, predictions, mask);
    add((summary.entity[gold.type] ??= counts()), occurrence);
    add(score, occurrence);
  }
  score.documents = 1;
  score.negatives = Number(!example.gold.length);
  score.falseAlarms = Number(!example.gold.length && predictions.length > 0);
  score.leaking = Number(score.exposed > 0);
  score.clean = example.input.length - score.sensitive;
  const redacted = mask.reduce((sum, hit) => sum + hit, 0);
  score.excess = redacted - (score.sensitive - score.exposed);
  add(summary.overall, score);
  add((summary.locale[example.locale] ??= counts()), score);
  add((summary.format[example.format] ??= counts()), score);
  return score;
};
