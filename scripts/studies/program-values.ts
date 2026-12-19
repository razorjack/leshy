import type { PrecisionCase } from "./precision.ts";

const templates = {
  status: "On branch @",
  checkout: "Switched to a new branch '@'",
  remote: "Your branch is ahead of '@' by 3 commits.",
  get: "TypeError: Cannot read properties of null (reading '@')",
  set: "TypeError: Cannot set properties of undefined (setting '@')",
  argument: 'RangeError [ERR_OUT_OF_RANGE]: The value of "@" is out of range.',
  custom: "TypeError: @ reported an unexpected error",
  prose: "Ask @ about the branch before merging.",
};
const surnames = [
  "Branch",
  "Reading",
  "Setting",
  "Properties",
  "Value",
  "Changes",
  "Stack",
  "Object",
  "Null",
  "Commit",
  "First",
  "String",
  "Green",
  "Lefèvre",
  "Haddad",
  "König",
  "Ibrahim",
  "Silva",
  "Sommer",
  "Wolf",
  "Fox",
  "Pérez",
  "Kowalski",
  "Lane",
];

const rowFor = (
  format: string,
  template: string,
  surname: string,
  variant: number,
): PrecisionCase => {
  const full = "Teresa " + surname;
  const value = [surname, surname.toLowerCase(), full][variant % 3]!;
  const field = 'full_name="' + full + '"';
  const first = variant % 6 < 3;
  const gap = variant < 6 ? "\r\n" : "\n\n[09:42] DEBUG retry=3\n\n";
  const message = template.replace("@", value);
  const input = first ? field + gap + message : message + gap + field;
  const start = first ? field.length + gap.length : 0;
  const name = (first ? 0 : message.length + gap.length) + 'full_name="'.length;
  const occurrence = start + template.indexOf("@");
  const end = occurrence + value.length;
  const gold = [
    { start: name, end: name + full.length, type: "person" },
    { start: occurrence, end, type: "person" },
  ].sort((a, b) => a.start - b.start);
  const controls = [
    { start, end: occurrence },
    { start: end, end: start + message.length },
  ].filter((r) => r.start < r.end);
  return { format, input, gold, controls, id: [format, surname, variant].join("/") };
};

// By construction the variable value refers to the declared person, even
// when the surrounding message uses the same word as fixed technical text.
export const programValues = () =>
  Object.entries(templates).flatMap(([format, template]) =>
    surnames.flatMap((surname) =>
      Array.from({ length: 12 }, (_, i) => rowFor(format, template, surname, i)),
    ),
  );
