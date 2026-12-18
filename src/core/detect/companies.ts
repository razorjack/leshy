import { locales, LOCALES } from "../generate/locales.ts";

// Short undotted suffixes such as AG and SE are also words in other
// languages. Require their conventional case when used as evidence.
const suffixes = new Set([
  ...locales.flatMap((locale) => LOCALES[locale].orgSuffixes ?? []),
  "GmbH & Co. KG",
  "OHG",
  "UG",
  "GbR",
  "SE",
  "z o.o.",
  "s.c.",
  "SKA",
  "SA",
  "Sp. komandytowa",
]);
const shortForms = new Set([...suffixes].filter((suffix) => suffix.length <= 2));
const forms = [...suffixes]
  .filter((suffix) => suffix.length > 2)
  .map((suffix) => " " + suffix.toLowerCase().replace(/\.$/, ""));

export const hasLegalForm = (text: string) => {
  if (text.length > 160 || !/^\p{L}[\p{L}\p{M}’'&.,\d \t-]+$/u.test(text)) return false;
  const name = text.replace(/[ \t]+/g, " ").replace(/\.$/, "");
  const last = name.slice(-2);
  if (name.length >= 4 && name.at(-3) === " " && shortForms.has(last)) {
    return !/\d (?:KG|KB)$/.test(name);
  }
  const lower = name.toLowerCase();
  return forms.some((form) => lower.endsWith(form));
};
