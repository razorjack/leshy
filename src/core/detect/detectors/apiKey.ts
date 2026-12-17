import type { StructuralDetector } from "../../types.ts";
import { generators } from "../../generate/generators.ts";
import { VENDOR_KEY } from "../../vendorKeys.ts";

export const apiKey: StructuralDetector = {
  id: "api-key",
  label: "API key",
  type: "api-key",
  kind: "structural",
  enabled: true,
  match: VENDOR_KEY,
  keys: /api[-_]?key/i,
  // The vendor prefix is the proof: a match is as certain as a checksum, so
  // it ranks TIER.VALIDATED and an `AWS_ACCESS_KEY_ID=AKIA…` line is not
  // spared by the db-ids preserve rule.
  validate: () => true,
  generate: generators["api-key"],
};
