import type { CustomDetector, KeyDetector } from "../../types.ts";
import { generators } from "../../generate/generators.ts";
import { afterLabel, DATE } from "./labelled.ts";

// A date is only PII when the field says whose birthday it is; the shape alone
// is a timestamp, which Leshy preserves.
export const birthDate: KeyDetector = {
  id: "birth-date",
  label: "Date of birth",
  type: "dob",
  kind: "key",
  enabled: true,
  keys: /(?:^|_)(?:dob(?:_\w+)?|birth(?:_?(?:date|day|year))?|bday|yob|(?:date|year)_?of_?birth|born(?:_?on)?)$/i,
  accepts: (value) => /\d/.test(value),
  generate: generators.dob,
};

/** "born 3 Aug 1986", "DOB 03/08/1986". Country packs add their own words. */
export const statedBirthDate: CustomDetector = {
  id: "stated-birth-date",
  label: "Date of birth in text",
  type: "dob",
  kind: "custom",
  enabled: true,
  match: (input) =>
    afterLabel(
      input,
      String.raw`\b(?:dob|d\.o\.b\.?|born(?: on)?|birth(?:day| ?date)|date of birth)`,
      DATE,
    ),
  generate: generators.dob,
};
