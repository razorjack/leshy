import type { StructuralDetector } from "../../types.ts";
import { generators } from "../../generate/generators.ts";

const weights = [6, 5, 7, 2, 3, 4, 5, 6, 7];
export const nip: StructuralDetector = {
  id: "pl-nip",
  label: "NIP (PL)",
  type: "nip",
  kind: "structural",
  enabled: true,
  match: /(?<!\w)\d{3}[- ]?\d{2,3}[- ]?\d{2}[- ]?\d{2,3}(?!\w)/g,
  heuristic: true,
  keys: /^(?:nip|numer_?nip)$/i,
  validate: (text) => {
    const digits = text.replace(/\D/g, "");
    if (digits.length !== 10 || /^(\d)\1+$/.test(digits)) return false;
    const sum = weights.reduce((sum, weight, index) => sum + weight * Number(digits[index]), 0);
    return sum % 11 === Number(digits[9]);
  },
  generate: generators.identifier,
};
