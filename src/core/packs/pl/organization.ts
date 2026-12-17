import type { StructuralDetector } from "../../types.ts";
import { generators } from "../../generate/generators.ts";

export const organization: StructuralDetector = {
  id: "pl-organization",
  label: "Organization (PL)",
  type: "org",
  kind: "structural",
  enabled: true,
  match:
    /(?<!\p{L})\p{Lu}[\p{L}'-]{1,40}(?: \p{Lu}[\p{L}'-]{1,40}){0,3} (?:(?:[Ss]p\.? *)?z *o\.? *o\.?|[Ss]p\.? *[pjk]\.?)/gu,
  generate: generators.org,
};
