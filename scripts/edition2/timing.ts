import assert from "node:assert/strict";
import { revisions } from "../studies/worker-edits.ts";

export const distribution = (values: number[]) => {
  assert(values.length > 0 && values.every((n) => Number.isFinite(n) && n >= 0));
  const sorted = [...values].sort((a, b) => a - b);
  const rank = (q: number) => sorted[Math.ceil(sorted.length * q) - 1]!;
  return { n: sorted.length, median: rank(0.5), p95: rank(0.95), p99: rank(0.99) };
};

export const editGroups = (values: number[]) => {
  const names = Object.keys(revisions);
  assert.equal(values.length, 96 * names.length);
  return [
    { name: "revisions", values: values.filter((_, i) => i % names.length !== 0) },
    ...names.map((name, index) => ({
      name,
      values: values.filter((_, i) => i % names.length === index),
    })),
  ];
};

export interface Conditions {
  header: Record<string, unknown>;
  sha256: string;
  exit: number;
  samples: number;
  first: number;
  last: number;
  bracket: [number, number];
  ticks: [number, number];
  peakLoad1: number;
  minFree: number;
}

export const busyPercent = (conditions: Conditions, start: number, end: number) => {
  const {
    first,
    last,
    bracket: [left, right],
    ticks: [idle, total],
    samples,
    exit,
  } = conditions;
  assert.equal(exit, 0);
  assert(Number.isInteger(samples) && samples >= 2);
  assert(first <= left && left <= start && start < end && end <= right && right <= last);
  assert(total > 0 && idle >= 0 && idle <= total);
  return 100 * (1 - idle / total);
};

export const rendererPeak = (readings: number[]) => {
  assert(Array.isArray(readings) && readings.every((v) => Number.isSafeInteger(v) && v > 0));
  return readings.length === 1 ? readings[0]! : "";
};

export const paired = (gliner: number[], nym: number[]) => {
  assert(gliner.length > 0 && gliner.length === nym.length);
  const differences = gliner.map((ms, i) => ms - nym[i]!).sort((a, b) => a - b);
  return {
    glinerFaster: differences.filter((d) => d < 0).length,
    nymFaster: differences.filter((d) => d > 0).length,
    ties: differences.filter((d) => d === 0).length,
    medianDelta: differences[Math.ceil(differences.length / 2) - 1]!,
  };
};
