import type { CustomDetector, Generate, StructuralDetector } from "../types.ts";
import { afterLabel, DATE } from "../detect/detectors/labelled.ts";
import { fakerFor } from "../generate/faker.ts";
import { generators } from "../generate/generators.ts";
import { reshape } from "../generate/shape.ts";

/** Digits weighted left to right. Missing digits count as zero. */
export const weightedSum = (digits: string, weights: number[]): number =>
  weights.reduce((sum, weight, index) => sum + weight * Number(digits[index] ?? 0), 0);

export const digitsOf = (text: string): string => text.replace(/\D/g, "");

export const luhn = (digits: string): boolean => {
  const sum = Array.from(digits)
    .reverse()
    .reduce((total, char, index) => {
      const doubled = Number(char) * (index % 2 === 0 ? 1 : 2);
      return total + (doubled > 9 ? doubled - 9 : doubled);
    }, 0);
  return sum % 10 === 0;
};

/**
 * Keeps the layout of a national id but always fails its check, so a fake never
 * matches an issued number and a second pass over free text leaves it alone.
 */
export const invalidId =
  (isValid: (text: string) => boolean): Generate =>
  (context) => {
    let fake = reshape(fakerFor(context.seed, "en"), context.original);
    for (let attempt = 0; isValid(fake) && attempt < 20; attempt++)
      fake = reshape(fakerFor(context.seedFor(`invalid:${attempt}`), "en"), context.original);
    return fake;
  };

interface NationalId {
  id: string;
  label: string;
  match: RegExp;
  keys: RegExp;
  /** Limits which values under a matching key are taken. */
  accepts?: (value: string, key: string) => boolean;
  validate: (text: string) => boolean;
  /** Set when the shape and check together still accept ordinary numbers. */
  heuristic?: boolean;
}

/** A national id with its own check: found by shape anywhere and by field name. */
export const nationalId = (rule: NationalId): StructuralDetector => ({
  ...rule,
  type: "identifier",
  kind: "structural",
  enabled: true,
  generate: invalidId(rule.validate),
});

interface LabelledId {
  id: string;
  label: string;
  /** Regex source of the words that introduce the value. */
  words: string;
  /** Regex source of the value. */
  value: string;
}

/** An id whose shape alone proves nothing, so the word before it has to. */
export const labelledId = (rule: LabelledId): CustomDetector => ({
  id: rule.id,
  label: rule.label,
  type: "identifier",
  kind: "custom",
  enabled: true,
  match: (input) => afterLabel(input, rule.words, rule.value),
  generate: generators.identifier,
});

/** `de-phone` belongs to DE; the settings list every pack side by side. */
const countryOf = (id: string): string => id.slice(0, 2).toUpperCase();

/** Birth dates introduced by a country's own words. */
export const labelledBirthDate = (id: string, words: string): CustomDetector => ({
  id,
  label: `Date of birth (${countryOf(id)})`,
  type: "dob",
  kind: "custom",
  enabled: true,
  match: (input) => afterLabel(input, words, DATE),
  generate: generators.dob,
});

/** Any number of phone length; the word before it carries the meaning. */
const ANY_PHONE = String.raw`(?:\+|00)?\(?\d(?:[ ()./-]{0,2}\d){6,13}(?![\d:]|[./-]\d)`;

/** Phone numbers introduced by a country's own words. */
export const labelledPhone = (id: string, words: string, value = ANY_PHONE): CustomDetector => ({
  id,
  label: `Phone number (${countryOf(id)})`,
  type: "phone",
  kind: "custom",
  enabled: true,
  match: (input) => afterLabel(input, words, value),
  generate: generators.phone,
});

/** A country's street grammar, the net under the model for full addresses. */
export const streetAddress = (id: string, country: string, match: RegExp): StructuralDetector => ({
  id,
  label: `Address (${country})`,
  type: "address",
  kind: "structural",
  enabled: true,
  match,
  generate: generators.address,
});
