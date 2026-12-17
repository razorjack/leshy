import { LOCALES } from "./locales.ts";

let knownNames: Set<string> | undefined;

/** Every first name in the locales Leshy ships, built on first use. */
const givenNames = (): Set<string> => {
  if (knownNames) return knownNames;
  knownNames = new Set();
  for (const { chain } of Object.values(LOCALES)) {
    for (const locale of chain) {
      for (const names of Object.values(locale.person?.first_name ?? {})) {
        for (const name of names ?? []) knownNames.add(name.toLowerCase());
      }
    }
  }
  return knownNames;
};

export const isGivenName = (word: string): boolean => givenNames().has(word.toLowerCase());
