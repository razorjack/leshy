import type { CustomDetector } from "../../types.ts";
import { generators } from "../../generate/generators.ts";

export const mod97 = (iban: string): boolean => {
  iban = iban.replace(/\s/g, "").toUpperCase();
  if (iban.length < 15 || iban.length > 34) return false;
  const rearranged = iban.slice(4) + iban.slice(0, 4);
  const expanded = rearranged.replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
  let remainder = 0;
  for (const chunk of expanded.match(/.{1,7}/g) ?? []) {
    remainder = Number(String(remainder) + chunk) % 97;
  }
  return remainder === 1;
};

const CANDIDATE =
  /(?<![A-Z0-9])[A-Z]{2}\d{2}(?:[A-Z0-9]{11,30}|(?:[ \u00a0][A-Z0-9]{4}){2,7}(?:[ \u00a0][A-Z0-9]{1,4})?)(?![A-Z0-9])/gi;

export const iban: CustomDetector = {
  id: "iban",
  label: "IBAN",
  type: "iban",
  kind: "custom",
  enabled: true,
  match: (input) => {
    const hits = [];
    for (const match of input.matchAll(CANDIDATE)) {
      // A word following a grouped IBAN can look like its last group.
      let text = match[0];
      while (text.length >= 15) {
        if (mod97(text)) {
          hits.push({ text, start: match.index, end: match.index + text.length });
          break;
        }
        const separator = Math.max(text.lastIndexOf(" "), text.lastIndexOf("\u00a0"));
        if (separator < 0) break;
        text = text.slice(0, separator);
      }
    }
    return hits;
  },
  keys: /iban/i,
  validate: mod97,
  generate: generators.iban,
};
