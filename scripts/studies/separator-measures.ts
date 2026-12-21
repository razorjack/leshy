/// <reference types="node" />
import assert from "node:assert/strict";
import { resolveConfig, type ConfigOverrides } from "../../src/core/config.ts";
import { detect, scrub } from "../../src/core/engine.ts";
import { styles, unstyled } from "../../src/core/detect/terminal.ts";
import type { ScrubResult, Span } from "../../src/core/types.ts";
import { splitInput, splitOutput } from "../../src/lib/segments.ts";
import type { Case } from "../climb/data.ts";
import { digest } from "../climb/score.ts";
import { coverageDelta } from "./coverage-delta.ts";
import { displaySeparators } from "./crossing-display.ts";
import { alternatives } from "./crossing-policy.ts";
import { compare, observe } from "./extension-measures.ts";

export const project = (input: string, old: Span[], original: ScrubResult, keep: string[]) => {
  const next = alternatives(input, old, [], []).get("display")!;
  const moved = next.flatMap((s, i) => (s === old[i] ? [] : [i]));
  if (!moved.length) return { candidate: original, moved, next };
  const candidate = displaySeparators(input, original, next, keep);
  const { output, replacements } = candidate;
  const source = splitInput(input, replacements),
    rendered = splitOutput(output, replacements);
  assert.equal(source.map((s) => s.text).join(""), input);
  assert.equal(rendered.map((s) => s.text).join(""), output);
  assert.equal(
    source.map((s) => (s.kind === "mark" ? s.replacement.fake : s.text)).join(""),
    output,
  );
  for (const [i, r] of replacements.entries()) {
    const before = original.replacements[i]!;
    assert.equal(output.slice(r.start, r.end), r.fake);
    assert.equal(input.slice(r.sourceStart, r.sourceEnd), next[i]!.text);
    assert.equal(r.fake, before.fake);
    assert.equal(r.type, before.type);
    assert.equal(r.detector, before.detector);
  }
  return { candidate, moved, next };
};

export const correct = async (input: string, predictions: Span[], overrides: ConfigOverrides) => {
  const config = resolveConfig({}, overrides);
  const context = { config, semantic: async () => predictions };
  const old = await detect(input, context);
  const original = await scrub(input, context);
  const { candidate } = project(input, old, original, config.keep);
  return { original, candidate };
};
export const touches = (r: ScrubResult, s: Span) =>
  r.replacements.some((h) => h.sourceStart < s.end && h.sourceEnd > s.start);
export const manual = (r: ScrubResult, s: Span) =>
  r.replacements.some(
    (h) => h.type === "manual" && h.sourceStart <= s.start && h.sourceEnd >= s.end,
  );

const jsonShape = (text: string) => {
  const body = unstyled(text)
    .replace(/^(?:TRACE )/, "")
    .replace(/\nretry=1$/, "")
    .trim();
  if (!body.startsWith("{")) return -1;
  try {
    const parsed = JSON.parse(body) as Record<string, unknown>;
    let depth = 1;
    for (const value of Object.values(parsed))
      if (typeof value === "string" && value.trim().startsWith("{")) {
        JSON.parse(value);
        depth = 2;
      }
    return depth;
  } catch {
    return -1;
  }
};

export const prefixSignature = (row: Case, r: ScrubResult) => {
  const suffix = row.format === "edit" ? "\nretry=1" : "";
  const end = row.input.length - suffix.length;
  const spans = r.replacements.filter((s) => s.sourceStart < end);
  const last = spans.at(-1);
  const length = last ? last.end + Math.max(0, end - last.sourceEnd) : end;
  return digest([r.output.slice(0, length), spans]);
};
export const effects = (row: Case, original: ScrubResult, candidate: ScrubResult) => {
  const a = observe(row, original);
  const b = candidate === original ? a : observe(row, candidate);
  const c = compare(row, a, b);
  const delta = coverageDelta(row, original.replacements, candidate.replacements);
  const json = jsonShape(row.input);
  const validBefore = json !== -1 && jsonShape(original.output) === json;
  const validAfter = json !== -1 && jsonShape(candidate.output) === json;
  let letters = 0,
    internal = 0,
    external = 0;
  for (const [i, r] of candidate.replacements.entries()) {
    const start = original.replacements[i]!.sourceStart;
    if (start === r.sourceStart) continue;
    const released = row.input.slice(start, r.sourceStart);
    letters += released.match(/[\p{L}\p{N}]/gu)?.length ?? 0;
    if (row.gold.some((g) => g.start < r.sourceStart && g.end > start)) internal++;
    else external++;
  }
  return {
    docs: 1,
    changed: c.changed,
    internal,
    external,
    lost: c.lost,
    lossDocuments: +(c.lost > 0),
    letters,
    restored: delta.visibleRestored,
    damaged: c.damaged,
    whole: c.whole,
    partial: c.partial,
    literal: a.readings.filter((r) => r.literal).length,
    unsafe: c.unsafe,
    alarms: c.alarms,
    invalid: c.invalid,
    baselineStyleFailure: +(styles(row.input) !== styles(original.output)),
    newWhole: c.newWhole,
    newDesktopWhole: c.newDesktopWhole,
    newLiteral: c.newLiteral,
    newUnsafe: c.newUnsafe,
    newAlarm: c.newAlarm,
    newInvalid: c.newInvalid,
    styleFailure: c.styleFailure,
    json: +(json > 0),
    nested: +(json === 2),
    invalidJSON: +(json > 0 && !validBefore),
    newInvalidJSON: +(validBefore && !validAfter),
    edit: +(row.format === "edit"),
    baselineEdit: 0,
    newEdit: 0,
    resolvedEdit: 0,
    directDifferent: 0,
    shownKeepFailed: 0,
    oldKeepFailed: 0,
    newKeepFailed: 0,
    ownerKeepFailed: 0,
    newOwnerFailures: 0,
    redactFailed: 0,
    exactPrediction: 0,
    exactKeepFailed: 0,
    externalKeepFailed: 0,
    conflictingDocuments: 0,
  };
};
