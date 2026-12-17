import type { CustomDetector, Detector, Replacement, ScrubResult, Span } from "./types.ts";
import type { ResolvedConfig } from "./config.ts";
import { detectByKey, scanKeyValues, type KeyValue } from "./detect/keyContext.ts";
import { detectEmbedded, encodeFake, decodedValue } from "./detect/embedded.ts";
import { detectStructural } from "./detect/structural.ts";
import { scanRecords } from "./detect/records/index.ts";
import type { Records } from "./detect/records/types.ts";
import { intersects, sortMerged } from "./detect/ranges.ts";
import { resolve, applySelections } from "./detect/resolve.ts";
import { makeContext, type SeedCache } from "./generate/context.ts";
import { findLeftovers } from "./leftovers.ts";

export interface EngineContext {
  config: ResolvedConfig;
  /** Model pass, or undefined when the model is disabled or still loading. */
  semantic?: (input: string) => Promise<Span[]>;
}

/** Key-value pairs and record fields, minus the values that are field names. */
const scanFields = (input: string, records: Records): KeyValue[] => {
  const labels = sortMerged(records.labels);
  const pairs = scanKeyValues(input).filter(
    (pair) => !intersects(labels, { start: pair.valueStart, end: pair.valueEnd }),
  );
  return [...pairs, ...records.fields];
};

/**
 * Detection pipeline: structural + key-context + semantic, resolved by
 * precedence into non-overlapping spans. Fully implemented and validated by
 * scripts/spike against docs/spike-samples (22/22 catches, 0 preserve hits).
 */
export const detect = async (input: string, context: EngineContext): Promise<Span[]> => {
  const detectors = context.config.detectors;
  const records = scanRecords(input, detectors);
  const keyValues = scanFields(input, records);

  const structuralSpans = detectStructural(input, detectors);
  const keySpans = detectByKey(input, detectors, keyValues);
  const semanticSpans = context.semantic ? await context.semantic(input) : [];
  const embeddedSpans = detectEmbedded(input, detectors, keyValues);
  const detectedSpans = [...structuralSpans, ...embeddedSpans, ...keySpans, ...semanticSpans];

  const spans = resolve(
    detectedSpans,
    input,
    detectors,
    context.config.preserve,
    keyValues,
    context.config.keep,
    [...records.syntax, ...records.labels],
  );
  return applySelections(input, spans, context.config.redact);
};

// Generator output may never contain these — they would corrupt the surrounding
// JSON/Ruby/log structure the user copies out (adr/0002). Violations reseed.
const FORBIDDEN = /["'\\\n\r]/;
const MAX_RETRIES = 8;
const manual: CustomDetector = {
  id: "manual",
  label: "Manual redaction",
  type: "manual",
  kind: "custom",
  enabled: true,
  match: () => [],
  generate: (context) => "redacted_" + context.seed.toString(36),
};

const NUMBER = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[Ee][+-]?\d+)?$/;

interface GenerateFakeOptions {
  input: string;
  originals: Set<string>;
  span: Span;
  detector: Detector;
  context: EngineContext;
  fakeOwners: Map<string, string>;
  seedCache: SeedCache;
}

const generateFake = async ({
  span,
  input,
  originals,
  detector,
  context,
  fakeOwners,
  seedCache,
}: GenerateFakeOptions): Promise<string> => {
  const original = decodedValue(span.text);
  const numeric =
    NUMBER.test(span.text) &&
    /[:[,]\s*$/.test(input.slice(Math.max(0, span.start - 64), span.start));
  for (let retry = 0; retry <= MAX_RETRIES + 1; retry++) {
    const generateContext = await makeContext({
      original,
      type: span.type,
      name: span.name,
      salt: context.config.salt,
      locale: context.config.locale,
      retry,
      cache: seedCache,
    });
    let fake: string;
    if (retry > MAX_RETRIES) {
      fake = numeric
        ? String(generateContext.seed)
        : "redacted_" + generateContext.seed.toString(36);
    } else {
      fake = detector.generate(generateContext);
    }
    if (numeric && !NUMBER.test(fake)) {
      fake = fake.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
    }
    if (!fake || fake === original || originals.has(fake) || FORBIDDEN.test(fake)) continue;
    // Two people may share a first name; only whole identities must not collide.
    if (span.name) return fake;
    const owner = fakeOwners.get(fake);
    if (owner !== undefined && owner !== generateContext.normalized) continue;
    fakeOwners.set(fake, generateContext.normalized);
    return encodeFake(span.text, fake);
  }
  throw new Error("Could not generate a safe replacement");
};

/**
 * Detect → derive → generate → splice. Fakes are spliced left-to-right; bytes
 * outside a span survive verbatim (byte fidelity, adr/0003). Within a run a
 * fake→source map guarantees the same value maps to one fake and two distinct
 * values never collide (reseeding via `:retry:n` on collision or charset
 * violation). Idempotence per adr/0002: structured types via fake-namespace
 * preserve rules; person/address/org within a run.
 */
export const scrub = async (input: string, context: EngineContext): Promise<ScrubResult> => {
  const spans = await detect(input, context);
  const detectorsById = new Map(
    context.config.detectors.map((detector) => [detector.id, detector]),
  );
  if (context.config.redact.length) detectorsById.set(manual.id, manual);
  const originals = new Set(spans.map((span) => span.text));
  const fakeOwners = new Map<string, string>();
  const seedCache: SeedCache = new Map();

  const replacements: Replacement[] = [];
  let output = "";
  let sourceCursor = 0;

  for (const span of spans) {
    const detector = detectorsById.get(span.detector);
    if (!detector) continue;

    const fake = await generateFake({
      input,
      originals,
      span,
      detector,
      context,
      fakeOwners,
      seedCache,
    });
    output += input.slice(sourceCursor, span.start);
    const start = output.length;
    output += fake;
    replacements.push({
      start,
      end: output.length,
      sourceStart: span.start,
      sourceEnd: span.end,
      fake,
      type: span.type,
      detector: span.detector,
      label: detector.label,
    });
    sourceCursor = span.end;
  }

  output += input.slice(sourceCursor);
  return { output, replacements, leftovers: findLeftovers(input, spans, context.config.keep) };
};
