/**
 * Core contracts for the Leshy scrubbing engine. Everything in src/core is pure
 * and side-effect free; the UI and the worker are thin shells over these types.
 * See docs/architecture.md and docs/adr/ for the reasoning behind each shape.
 */

import type { Locale } from "./generate/locales.ts";

export type { Locale };

/** Built-in entity types. Custom detectors may introduce new string ids. */
export type EntityType =
  | "person"
  | "username"
  | "org"
  | "address"
  | "street"
  | "city"
  | "postcode"
  | "email"
  | "phone"
  | "ip"
  | "mac"
  | "hostname"
  | "trait"
  | "credit-card"
  | "iban"
  | "jwt"
  | "api-key"
  | "secret"
  | "uuid"
  | "dob"
  | "geo"
  | "card-code"
  | "card-expiry"
  | "ssn"
  | "pesel"
  | "steuer-id"
  | (string & {});

export type DetectorId = string;

/** Where a span came from. Determines its default precedence tier. */
export type SpanSource = "structural" | "key-context" | "semantic";

export type NamePart = "first" | "middle" | "last" | "login";

/** A detected occurrence of an entity in the raw input text. */
export interface Span {
  /** Char offset into the raw input, inclusive. */
  start: number;
  /** Char offset into the raw input, exclusive. */
  end: number;
  /** Exactly input.slice(start, end). */
  text: string;
  type: EntityType;
  detector: DetectorId;
  source: SpanSource;
  /** Model confidence for semantic spans; 1 for structural and key-context. */
  score: number;
  /** True when the detector's validate() passed — promotes to TIER.VALIDATED. */
  validated?: boolean;
  /**
   * Set on one word of a person found elsewhere in the input, so `Anna` gets
   * the first name of the fake that replaces `Anna Nowak`.
   */
  name?: { of: string; part: NamePart };
}

/**
 * Precedence tiers (higher wins when spans overlap; losers are trimmed to
 * their uncovered remainder, never silently dropped — see resolve.ts):
 *
 *   500 PRESERVE_FAKE   values in Leshy's own fake namespaces (idempotence)
 *   400 VALIDATED       structural detectors whose validate() passed a checksum
 *   350 PRESERVE_RULE   preserve rules (db ids, timestamps)
 *   300 STRUCTURAL      structural detectors without a validator
 *   200 KEY_CONTEXT     values under a PII-suggesting key
 *   100 SEMANTIC        model spans
 */
export const TIER = {
  PRESERVE_FAKE: 500,
  VALIDATED: 400,
  PRESERVE_RULE: 350,
  STRUCTURAL: 300,
  KEY_CONTEXT: 200,
  SEMANTIC: 100,
} as const;

/** Deterministic helpers handed to generators. All derivation is keyed off the
 * normalised source value + the user salt — nothing is ever stored. */
export interface GenerateContext {
  /** The matched source text. */
  original: string;
  /** normalise(original) — the identity key the fake is derived from. */
  normalized: string;
  /** 32-bit seed derived from (salt, entity type, normalized). Deterministic. */
  seed: number;
  /**
   * Derive an extra seed in a named scope, e.g. seedFor('domain') when an
   * email generator needs independent randomness for the domain part.
   */
  seedFor: (scope: string) => number;
  /**
   * Name parts of the value, taken from the local part of a mailbox, or null
   * when it does not read like a name.
   */
  personTokens: string[] | null;
  /**
   * Linked identities: derived from personTokens instead of the whole value, so
   * "jan.kowalski@…", "jan_kowalski" and "Jan Kowalski" map to one fake person.
   */
  personSeed: number;
  /** Which word of the fake person to produce; unset for a whole value. */
  namePart?: NamePart;
  /**
   * The locale to generate in. Under `locale: 'auto'` it is sniffed from `hint`
   * (the matched value when omitted); under an explicit locale the hint is
   * ignored. Generators that resolve a person pass the token sequence the
   * person seed is keyed on, so a name and its linked email agree (adr/0002).
   */
  localeFor: (hint?: string) => Locale;
}

/**
 * Produces the replacement for a matched value. Must be deterministic in context
 * (same context ⇒ same output), must preserve the entity's format, and must not
 * contain quotes, backslashes or newlines (the engine rejects and reseeds).
 */
export type Generate = (context: GenerateContext) => string;

export interface DetectorBase {
  /** Short unambiguous id, e.g. 'email', 'pesel'. */
  id: DetectorId;
  /** Human label shown when hovering a replaced token, e.g. 'Email address'. */
  label: string;
  type: EntityType;
  enabled: boolean;
  /**
   * Key-context boost: when a key matching this pattern is found in the input
   * (any of the supported syntaxes — JSON, Ruby, JS, logfmt), its value
   * becomes a span of this detector at TIER.KEY_CONTEXT.
   */
  keys?: RegExp;
  /**
   * Narrows `keys` to values of a plausible shape. A rejected value is offered
   * to the next detector that claims the key.
   */
  accepts?: (value: string, key: string) => boolean;
  generate: Generate;
}

/** Regex candidates, optionally validated (checksum etc.). */
export interface StructuralDetector extends DetectorBase {
  kind: "structural";
  /** Global regex run over the raw input. */
  match: RegExp;
  /**
   * Rejects false candidates (Luhn, mod-97, PESEL checksum…). A passing
   * validator promotes the span to TIER.VALIDATED unless `heuristic` is set.
   */
  validate?: (candidate: string, input: string, start: number) => boolean;
  /**
   * Set when validate() only makes a candidate plausible (a digit count, a
   * length) instead of proving it. Such a span stays at TIER.STRUCTURAL, so
   * preserve rules still beat it — otherwise a grouped `trace_id` would be
   * scrubbed as a phone number (ADR-0004).
   */
  heuristic?: boolean;
}

/** Zero-shot labels resolved by the GLiNER model. */
export interface SemanticDetector extends DetectorBase {
  kind: "semantic";
  /** Labels passed to the model, e.g. ['person']. First label is canonical. */
  labels: string[];
  /** Per-detector override of config.semantic.threshold. */
  threshold?: number;
  /**
   * Score a span needs to stand alone. Between the two cutoffs it only extends
   * a more confident neighbour, such as the house number beside a street.
   */
  loneThreshold?: number;
}

/**
 * Matched only by `keys` — no text pattern of its own. Address components
 * (`city`, `zip`) have no recognisable shape outside the field that names them.
 */
export interface KeyDetector extends DetectorBase {
  kind: "key";
  keys: RegExp;
}

/** Arbitrary matching logic for cases regex can't express. */
export interface CustomDetector extends DetectorBase {
  kind: "custom";
  match: (input: string) => Array<Pick<Span, "start" | "end" | "text">>;
  validate?: (candidate: string, input: string, start: number) => boolean;
  /** See StructuralDetector.heuristic. */
  heuristic?: boolean;
}

export type Detector = StructuralDetector | SemanticDetector | KeyDetector | CustomDetector;

/**
 * Preserve rules mark ranges that must NOT be scrubbed. They beat key-context
 * and semantic spans, but never a validated structural match (a checksummed
 * PESEL under an `id:` key is still redacted — recall first).
 */
export interface PreserveRule {
  id: string;
  /** Preserve values sitting under keys matching this pattern (`id`, `_id`…). */
  keys?: RegExp;
  /**
   * Preserve values of this shape (timestamps, version strings…). With `keys`
   * it narrows the rule to values under those keys; alone it spares every
   * detected span whose whole text matches.
   */
  match?: RegExp;
  /**
   * Membership test for Leshy's own fake namespaces (TEST-NET IPs, .example
   * emails, future-century PESELs). Runs at TIER.PRESERVE_FAKE so re-scrubbing
   * scrubbed output is a no-op.
   */
  isFake?: (text: string) => boolean;
  enabled: boolean;
}

/**
 * A country's detection rules, selected as a unit. Country-neutral detectors
 * (email, IBAN, card, IP) are always on; anything that only makes sense inside
 * one country's documents — a national id, a local address grammar — belongs to
 * a pack, so a user in São Paulo is not carrying Polish rules by default and a
 * user in Berlin can have German ones.
 */
export interface CountryPack {
  /** ISO 3166-1 alpha-2, lowercase: 'pl', 'us'. */
  id: string;
  /** Country name, shown in the settings picker. */
  label: string;
  /** The locale that pairs with this country, offered alongside it in the UI. */
  locale: Locale;
  detectors: Detector[];
  keyAliases?: Record<DetectorId, RegExp>;
  /**
   * Preserve rules the pack's own detectors need — in practice the membership
   * test for the fake namespace its generators draw from. They load and unload
   * with the pack, which is what keeps idempotence a pack-local property.
   */
  preserve?: PreserveRule[];
}

/** A named locale, or per-value detection. */
export type LocaleSetting = Locale | "auto";

export interface SemanticConfig {
  /** Model id under /models/. See docs/adr/0001-pii-detection.md. */
  model: string;
  /** An explicit global cutoff replaces the model defaults. */
  threshold: number;
  /** Overrides by detector id, applied after the global cutoff. */
  thresholds?: Record<string, number>;
  /** Run the model at all; off means rule-based detection only. */
  enabled: boolean;
}

/** Shape of leshy.config.ts. All fields optional; merged over the defaults. */
export interface LeshyConfig {
  /** Custom detectors, appended to the built-ins. */
  detectors?: Detector[];
  /** Built-in detector ids to disable (e.g. 'org'). */
  disable?: DetectorId[];
  /** Off-by-default built-ins to enable (e.g. 'uuid'). */
  enable?: DetectorId[];
  /**
   * Country packs to load, by id. Defaults to all of them: an unexpected
   * national id over-scrubs, a missing one leaks (recall first).
   */
  countries?: string[];
  /** Extra preserve rules. */
  preserve?: PreserveRule[];
  /**
   * Salts the real→fake derivation. Default: 'leshy-v1' (reproducible out of
   * the box). Set your own to make your mapping private to you.
   */
  salt?: string;
  /**
   * Locale the fakes are generated in. 'auto' (the default) picks one per value
   * from the marker patterns in generate/locales.ts.
   */
  locale?: LocaleSetting;
  semantic?: Partial<SemanticConfig>;
}

/** A single substitution that was applied to produce the output. */
export interface Replacement {
  /** Range in the OUTPUT string (for highlighting). */
  start: number;
  end: number;
  /** Range in the input string it replaced. */
  sourceStart: number;
  sourceEnd: number;
  fake: string;
  type: EntityType;
  detector: DetectorId;
  /** Human label of the detector, for the hover tooltip. */
  label: string;
}

/** Why a value that stayed in the text deserves a look. */
export type LeftoverReason = "number" | "token" | "email" | "birth-date";

export interface Leftover {
  text: string;
  reason: LeftoverReason;
  /** How often the value occurs. */
  count: number;
}

export interface ScrubResult {
  output: string;
  replacements: Replacement[];
  /** Suspicious values that no detector claimed (see leftovers.ts). */
  leftovers: Leftover[];
}
