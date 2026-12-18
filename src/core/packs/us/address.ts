import type { StructuralDetector } from "../../types.ts";
import { generators } from "../../generate/generators.ts";

const street = String.raw`\b\d{1,6}(?:[ \t]+[\p{L}\p{M}\d.'’-]+){1,6}`;
const locality = String.raw`\p{Lu}[\p{L}\p{M}'-]{0,40}(?: (?:St\. |\p{Lu})[\p{L}\p{M}'-]{0,40}){0,3}`;
const zip = String.raw`\d{5}(?:-\d{4})?\b`;
const unit = String.raw`(?:,?\s+(?:Apt\.?|Unit|Suite|#)\s*[\w-]+)?`;
const postal = street + " " + zip + " " + locality;
const suffix =
  "St(?:reet)?|Ave(?:nue)?|Rd|Road|Ln|Lane|Dr(?:ive)?|Blvd|Boulevard|Way|Court|Ct|Place|Pl|Terrace|Ter|Circle|Cir|Pkwy|Parkway|Hwy|Highway|Trail|Trl|Square|Sq";
// Without a city only a capitalised street with a full suffix is safe.
const streetOnly = String.raw`\b\d{1,6}(?: (?:[NSEW]|North|South|East|West))?(?: \p{Lu}[\p{L}\p{M}'’-]+){1,3} (?:Street|Avenue|Road|Lane|Drive|Boulevard|Blvd|Terrace|Court|Parkway|Circle|Highway)\b`;
const poBox = String.raw`\bP\.?O\.? Box \d{1,6}(?:,? ${locality},? [A-Z]{2} ${zip})?`;
const standard =
  street +
  String.raw`\s+(?:${suffix})\.?(?: (?:NW|NE|SW|SE|[NSEW])\b)?` +
  unit +
  String.raw`,?\s+` +
  locality +
  ",? [A-Z]{2} " +
  zip;

export const address: StructuralDetector = {
  id: "us-address",
  type: "address",
  label: "Address (US)",
  enabled: true,
  kind: "structural",
  match: new RegExp([standard, postal, poBox, streetOnly].join("|"), "gu"),
  generate: generators.address,
};
