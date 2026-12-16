import type { StructuralDetector } from "../../types.ts";
import { generators } from "../../generate/generators.ts";

const street = String.raw`\b\d{1,6}(?:[ \t]+[\p{L}\d.'’-]+){1,6}`;
const locality = String.raw`\p{Lu}[\p{L}'-]*(?: (?:St\. |\p{Lu})[\p{L}'-]*){0,3}`;
const zip = String.raw`\d{5}(?:-\d{4})?\b`;
const unit = String.raw`(?:,?\s+(?:Apt\.?|Unit|Suite|#)\s*[\w-]+)?`;
const postal = street + " " + zip + " " + locality;
const standard =
  street +
  String.raw`\s+(?:St(?:reet)?|Ave(?:nue)?|Rd|Road|Ln|Lane|Dr(?:ive)?|Blvd|Way|Court|Ct|Place|Pl)\.?` +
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
  match: new RegExp(standard + "|" + postal, "gu"),
  generate: generators.address,
};
