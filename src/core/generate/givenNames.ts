import { LOCALES } from "./locales.ts";

const vocabulary = (kind: "first_name" | "last_name") => {
  let words: Set<string> | undefined;
  return (word: string): boolean => {
    if (!words) {
      words = new Set();
      for (const { chain } of Object.values(LOCALES)) {
        for (const locale of chain) {
          for (const names of Object.values(locale.person?.[kind] ?? {})) {
            for (const name of names ?? []) words.add(name.toLowerCase());
          }
        }
      }
    }
    return words.has(word.toLowerCase());
  };
};

export const isGivenName = vocabulary("first_name");
export const isSurname = vocabulary("last_name");
