import type { CustomDetector, Generate, StructuralDetector } from "../../types.ts";
import { afterLabel } from "../../detect/detectors/labelled.ts";
import { fakerFor } from "../../generate/faker.ts";
import { pad } from "../../generate/shape.ts";

const generate: Generate = (context) => {
  const faker = fakerFor(context.seed, "en");
  let area = faker.number.int({ min: 1, max: 899 });
  if (area === 666) area = 665;
  const serial = faker.number.int({ min: 1, max: 9999 });
  // Group "00" is never issued — Leshy's SSN fake namespace.
  return `${pad(area, 3)}-00-${pad(serial, 4)}`;
};

const isIssued = (digits: string): boolean =>
  !/^(?:000|666)/.test(digits) && digits.slice(3, 5) !== "00" && digits.slice(5) !== "0000";

/** "SSN 123456789": without dashes only the label tells it from any number. */
export const statedSsn: CustomDetector = {
  id: "stated-ssn",
  label: "US SSN in text",
  type: "ssn",
  kind: "custom",
  enabled: true,
  match: (input) =>
    afterLabel(
      input,
      String.raw`\b(?:ssn|social(?: security)?(?: number)?)`,
      String.raw`\d{3}[ -]?\d{2}[ -]?\d{4}(?![\d-])`,
    ).filter((hit) => isIssued(hit.text.replace(/\D/g, ""))),
  generate,
};

export const ssn: StructuralDetector = {
  id: "ssn",
  label: "US SSN",
  type: "ssn",
  kind: "structural",
  enabled: true,
  match: /(?<![\d-])\d{3}-\d{2}-\d{4}(?![\d-])/g,
  keys: /(?:^|_)ssn(?:_?(?:number|no))?$|social_?security/i,
  validate: (text) => isIssued(text.replace(/\D/g, "")),
  generate,
};
