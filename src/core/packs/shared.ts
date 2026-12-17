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
 * Keeps the layout of a national id but always fails its check, so a fake is
 * recognisably not an issued number and a second pass leaves it alone.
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

/** Birth dates introduced by a country's own words. */
export const labelledBirthDate = (id: string, words: string): CustomDetector => ({
  id,
  label: "Date of birth",
  type: "dob",
  kind: "custom",
  enabled: true,
  match: (input) => afterLabel(input, words, DATE),
  generate: generators.dob,
});

/** Phone numbers introduced by a country's own words. */
export const labelledPhone = (id: string, words: string, value: string): CustomDetector => ({
  id,
  label: "Phone number",
  type: "phone",
  kind: "custom",
  enabled: true,
  match: (input) => afterLabel(input, words, value),
  generate: generators.phone,
});
