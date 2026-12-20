import { separateNames } from "./detect/nameLists.ts";
import { terminalSpans, unstyled, styles } from "./detect/terminal.ts";
import type { CustomDetector, Detector, Replacement, ScrubResult, Span } from "./types.ts";
import type { ResolvedConfig } from "./config.ts";
import { detectByKey, scanKeyValues, type KeyValue } from "./detect/keyContext.ts";
import {
  compactValue,
  detectEmbedded,
  encodeFake,
  decodedValue,
  usesFormSpaces,
  type PayloadSyntax,
} from "./detect/embedded.ts";
import { detectStructural } from "./detect/structural.ts";
import { scanRecords } from "./detect/records/index.ts";
import type { Records } from "./detect/records/types.ts";
import { intersects, sortMerged, subtract } from "./detect/ranges.ts";
import { resolve, applySelections } from "./detect/resolve.ts";
import { makeContext, type SeedCache } from "./generate/context.ts";
import { findLeftovers } from "./leftovers.ts";

export interface EngineContext {
  config: ResolvedConfig;
  /** Model pass, or undefined when the model is disabled or still loading. */
  semantic?: (input: string) => Promise<Span[]>;
}

/** Key-value pairs and record fields, excluding field names and syntax. */
const scanFields = (input: string, records: Records, detectors: Detector[]): KeyValue[] => {
  const labels = sortMerged(records.labels);
  const pairs = scanKeyValues(input, records.syntaxStarts, detectors).filter(
    (pair) => !intersects(labels, { start: pair.valueStart, end: pair.valueEnd }),
  );
  return [...pairs, ...records.fields];
};

const scan = (input: string, config: ResolvedConfig, semanticSpans: Span[]) => {
  const detectors = config.detectors;
  const records = scanRecords(input, detectors);
  const keyValues = scanFields(input, records, detectors);

  const structuralSpans = detectStructural(input, detectors);
  const keySpans = detectByKey(input, detectors, keyValues);
  const embedded = detectEmbedded(input, detectors, keyValues, semanticSpans);
  const detectedSpans = [...structuralSpans, ...embedded.spans, ...keySpans, ...embedded.semantic];

  const result = resolve(detectedSpans, input, detectors, config.preserve, keyValues, config.keep, [
    ...records.syntax,
    ...records.labels,
    ...embedded.syntax,
  ]);
  return {
    ...result,
    captions: records.captions,
    printedSyntax: [...records.printedSyntax, ...embedded.printedSyntax],
  };
};

// Inside a serialized JSON string, a prediction starting on the n of
// a newline leaves an invalid escape. Preserve cut controls while allowing
// a complete value, including any interior controls, to keep its seed.
const cutSyntax = (syntax: PayloadSyntax[], spans: Span[]) => {
  if (!syntax.some((range) => range.control)) return syntax;
  const edges = new Set(
    spans.filter((span) => span.source === "semantic").flatMap((span) => [span.start, span.end]),
  );
  return syntax.filter(({ control, start, end }) => {
    if (!control) return true;
    for (let i = start + 1; i < end; i++) if (edges.has(i)) return true;
    return false;
  });
};

// Cutting a prediction before resolving overlaps can expose an adjacent
// value or change repeat evidence. Trim only the final model fragments.
const trimPrintedSyntax = (
  input: string,
  spans: Span[],
  syntax: PayloadSyntax[],
  keep: string[],
) => {
  if (!syntax.length) return spans;
  const ranges = sortMerged(cutSyntax(syntax, spans));
  const kept = new Set(keep);
  return spans.flatMap((span) => {
    if (!intersects(ranges, span)) return [span];
    // The visible scan may claim the whole value, leaving a lone
    // opening or closing quote from a wider match on the colored line.
    if (span.source !== "semantic" && !/^["'`]$/.test(span.text)) return [span];
    return subtract(ranges, span)
      .map(({ start, end }) => ({ ...span, start, end, text: input.slice(start, end) }))
      .filter((part) => !kept.has(part.text));
  });
};

/** Returns non-overlapping source ranges in document order, including manual selections. */
export const detect = async (input: string, context: EngineContext): Promise<Span[]> => {
  const predictions = context.semantic ? await context.semantic(input) : [];
  const original = scan(input, context.config, predictions);
  const spans = terminalSpans(
    input,
    original,
    (text) => scan(text, context.config, []),
    context.config.keep,
  );
  const values = trimPrintedSyntax(input, spans, original.printedSyntax, context.config.keep);
  const lists = separateNames(input, values, predictions, context.config.keep);
  return applySelections(input, lists, context.config.redact);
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
  const form = usesFormSpaces(input, span);
  const text = unstyled(span.text);
  const compact = form ? text.replaceAll("+", " ") : unstyled(compactValue(input, span));
  const decoded = decodedValue(compact);
  // Address locale markers need the same canonical spelling as the seed.
  const original = span.type === "address" ? decoded.normalize("NFC") : decoded;
  const numeric =
    NUMBER.test(text) && /[:[,]\s*$/.test(input.slice(Math.max(0, span.start - 64), span.start));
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
    if (form) return encodeURIComponent(fake).replaceAll("%20", "+");
    return encodeFake(text, fake);
  }
  throw new Error("Could not generate a safe replacement");
};

/**
 * Copy the gaps between spans verbatim. Each replacement records both ranges
 * because the generated text can differ in length from the original.
 */
export const scrub = async (input: string, context: EngineContext): Promise<ScrubResult> => {
  const spans = await detect(input, context);
  const detectorsById = new Map(
    context.config.detectors.map((detector) => [detector.id, detector]),
  );
  if (context.config.redact.length) detectorsById.set(manual.id, manual);
  const originals = new Set(spans.map((span) => unstyled(span.text)));
  const fakeOwners = new Map<string, string>();
  const seedCache: SeedCache = new Map();

  const replacements: Replacement[] = [];
  let output = "";
  let sourceCursor = 0;

  for (const span of spans) {
    const detector = detectorsById.get(span.detector);
    if (!detector) continue;

    const generated = await generateFake({
      input,
      originals,
      span,
      detector,
      context,
      fakeOwners,
      seedCache,
    });
    // Keep an internal style change after the replacement so it still
    // applies to the following text without splitting the new identity.
    const fake = span.detector === manual.id ? generated : generated + styles(span.text);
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
