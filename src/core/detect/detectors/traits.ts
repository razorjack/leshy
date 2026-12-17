import type { Generate, KeyDetector } from "../../types.ts";
import { fakerFor } from "../../generate/faker.ts";
import { generators } from "../../generate/generators.ts";

const oneOf =
  (choices: string[]): Generate =>
  (context) => {
    const others = choices.filter(
      (choice) => choice.toLowerCase() !== context.original.trim().toLowerCase(),
    );
    return fakerFor(context.seed, "en").helpers.arrayElement(others);
  };

const ageInYears: Generate = (context) =>
  String(fakerFor(context.seed, "en").number.int({ min: 18, max: 89 }));

const trait = (
  id: string,
  label: string,
  keys: RegExp,
  generate: Generate,
  accepts?: KeyDetector["accepts"],
): KeyDetector => ({
  id,
  label,
  type: "trait",
  kind: "key",
  enabled: false,
  keys,
  accepts,
  generate,
});

/**
 * Facts about a person that identify nobody alone, but are sensitive next to
 * anything that does. Off by default: they are often the very values being
 * debugged, and `status`, `type` or `condition` read the same in any domain.
 */
export const traits: KeyDetector[] = [
  trait(
    "age",
    "Age",
    /(?:^|_)(?<!(?:max|min|cache|image|file)_)age(?:_?years)?$/i,
    ageInYears,
    (value) => /^\d{1,3}$/.test(value),
  ),
  trait(
    "gender",
    "Gender",
    /(?:^|_)(?:gender(?:_?identity)?|sex)$/i,
    oneOf(["female", "male", "nonbinary", "unspecified"]),
  ),
  trait(
    "orientation",
    "Sexual orientation",
    /(?:^|_)(?:sexual_?)?orientation$/i,
    oneOf(["straight", "gay", "bisexual", "undisclosed"]),
    // Screens and images have an orientation too.
    (value) => !/^(?:portrait|landscape|horizontal|vertical|\d+)$/i.test(value),
  ),
  trait(
    "beliefs",
    "Religion and politics",
    /(?:^|_)(?:religion|faith|denomination|political_?(?:party|view|affiliation)s?|union_?membership)$/i,
    oneOf(["undisclosed", "none", "other", "unspecified"]),
  ),
  trait(
    "origin",
    "Ethnicity and nationality",
    /(?:^|_)(?:ethnicity|ethnic_?(?:group|origin)|race|nationality|citizenship|country_?of_?birth)$/i,
    oneOf(["undisclosed", "other", "unspecified", "mixed"]),
  ),
  trait(
    "marital-status",
    "Marital status",
    /(?:^|_)marital(?:_?status)?$|^civil_?status$/i,
    oneOf(["single", "married", "divorced", "widowed"]),
  ),
  trait(
    "health",
    "Health information",
    /(?:^|_)(?:diagnos[ie]s|medications?|prescriptions?|allerg(?:y|ies)|medical_?(?:condition|history|notes)|disability|symptoms?|icd_?10(?:_?code)?|treatment|hiv_?status)$/i,
    oneOf(["seasonal allergy", "mild asthma", "lower back pain", "migraine", "iron deficiency"]),
  ),
  trait(
    "blood-type",
    "Blood type",
    /^blood_?(?:type|group)$/i,
    oneOf(["O+", "A+", "B+", "AB+", "O-", "A-", "B-", "AB-"]),
  ),
  trait(
    "income",
    "Salary and income",
    /(?:^|_)(?:salary|wage|income|compensation|net_?worth|credit_?score)$/i,
    generators.identifier,
    (value) => /\d/.test(value),
  ),
];
