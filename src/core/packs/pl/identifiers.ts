import type { Generate, StructuralDetector } from "../../types.ts";
import { mod97 } from "../../detect/detectors/iban.ts";
import { fakerFor } from "../../generate/faker.ts";
import { ibanCheckDigits } from "../../generate/generators.ts";
import { digit } from "../../generate/shape.ts";
import { digitsOf, labelledBirthDate, labelledId, labelledPhone, nationalId } from "../shared.ts";

const bankAccountFake: Generate = (context) => {
  const faker = fakerFor(context.seed, "en");
  const bban = Array.from({ length: 24 }, () => digit(faker)).join("");
  const digits = ibanCheckDigits("PL", bban) + bban;
  let index = 0;
  return context.original.replace(/\d/g, () => digits[index++] ?? digit(faker));
};

/** An NRB is an IBAN without its country code, the way Poles write it. */
export const bankAccount: StructuralDetector = {
  id: "pl-bank-account",
  label: "Bank account (PL)",
  type: "account",
  kind: "structural",
  enabled: true,
  match: /(?<![\w-])\d{2}(?:[ \u00a0-]?\d{4}){6}(?![\w-])/g,
  keys: /(?:^|_)(?:nr_?konta|numer_?konta|rachunek|nr_?rachunku|numer_?rachunku|nrb)$/i,
  validate: (text) => mod97("PL" + digitsOf(text)),
  generate: bankAccountFake,
};

/** Letters count from A=10; the fourth character is the check digit. */
const isIdentityCard = (text: string): boolean => {
  const characters = text.replace(/\s/g, "");
  if (!/^[A-Z]{3}\d{6}$/.test(characters)) return false;
  const values = Array.from(characters, (char) => parseInt(char, 36));
  const weights = [7, 3, 1, 9, 7, 3, 1, 7, 3];
  return weights.reduce((sum, weight, index) => sum + weight * values[index]!, 0) % 10 === 0;
};

export const identityCard = nationalId({
  id: "pl-identity-card",
  label: "Identity card (PL)",
  match: /(?<![\p{L}\d])[A-Z]{3} ?\d{6}(?![\p{L}\d])/gu,
  keys: /(?:^|_)(?:nr|numer|seria)_?(?:i_?numer_?)?dowodu(?:_?osobistego)?$/i,
  validate: isIdentityCard,
  // One random code in ten passes, and the shape is common for tickets.
  heuristic: true,
});

export const labelledIdentity = labelledId({
  id: "pl-labelled-id",
  label: "Personal identifier (PL)",
  words: String.raw`\b(?:dow[oó]d(?:u)?(?: osobist(?:y|ego))?|seria(?: i n(?:r|umer))?|paszport(?:u)?|regon|krs|nip|pesel|prawo jazdy|legitymacj[ai])(?: (?:seria|nr|numer))?`,
  value: String.raw`(?=[A-Z \d-]*\d{3})(?:[A-Z]{2,3} ?)?\d[\d -]{3,14}\d(?![\p{L}\d])`,
});

export const birthDateWords = labelledBirthDate(
  "pl-birth-date",
  String.raw`\b(?:ur\.|urodz\.|urodzon[yae](?: dnia| w dniu)?|data ur(?:odzenia|\.)?)`,
);

export const phoneWords = labelledPhone(
  "pl-phone",
  String.raw`\b(?:(?:m[oó]j )?(?:numer|nr)(?: tel(?:efonu|\.)?)?|telefon\w*|kom(?:[oó]rk\w+|\.)|zadzwo\w+(?: (?:do|na|pod)(?: \w+)?)?|dzwoni\w+(?: (?:do|na|pod)(?: \w+)?)?)`,
  String.raw`(?:\+?48[ -]?)?[1-9]\d{2}[ -]?\d{3}[ -]?\d{3}(?![\d-])|[1-9]\d[ -]\d{3}[ -]\d{2}[ -]\d{2}(?![\d-])`,
);
