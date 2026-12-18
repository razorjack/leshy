import type { StructuralDetector } from "../../types.ts";
import { generators } from "../../generate/generators.ts";

// Deterministic safety net for Polish street addresses — costs nothing and
// guarantees recall on the `ul. X 12/4, 00-001 City` anatomy even when the
// model is disabled or misses (validated in the spike).
export const address: StructuralDetector = {
  id: "pl-address",
  label: "Address (PL)",
  type: "address",
  kind: "structural",
  enabled: true,
  match:
    /(?<![\p{L}\p{M}])(?:(?:ul|al|os|pl|wyb|bulw)\.|rondo|skwer|szosa|ogr(?:ó|o\u0301)d|wyspa|park|droga|rynek)\s*(?:\d+ )?\p{Lu}[\p{L}\p{M}\d. -]{0,80}? \d+[a-zA-Z]?(?:(?:\/| m\.? ?)\d+[a-zA-Z]?)?(?:,?\s+\d{2}-\d{3} \p{Lu}[\p{L}\p{M}-]{0,40}(?: \p{Lu}[\p{L}\p{M}-]{0,40}){0,2})?|(?<![\p{L}\p{M}])(?:\p{Lu}[\p{L}\p{M}-]{0,40} ){1,3}\d+[a-zA-Z]?(?:(?:\/| m\.? ?)\d+[a-zA-Z]?)?,?[ \t]+\d{2}-\d{3} \p{Lu}[\p{L}\p{M}-]{0,40}(?: \p{Lu}[\p{L}\p{M}-]{0,40}){0,2}/gu,
  generate: generators.address,
};
