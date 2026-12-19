import type { PrecisionCase } from "./precision.ts";

const headings = {
  explore: [
    "Changes not staged for commit",
    "Details",
    "Error",
    "Request parameters",
    "Payload",
    "Record",
    "Job arguments",
    "Context",
    "User",
    "Patient",
    "Company",
    "Author",
    "Address",
    "Customer",
    "Contact",
    "Owner",
  ],
  confirm: [
    "Changes to be committed",
    "Response body",
    "Warning",
    "Query parameters",
    "Metadata",
    "Entry",
    "Task attributes",
    "Result",
    "Account",
    "Employee",
    "Organization",
    "Reviewer",
    "Location",
    "Client",
    "Recipient",
    "Sender",
  ],
};

const fields = {
  explore: [
    ["status", "pending"],
    ["attempt", "5"],
    ["mode", "sync"],
    ["retry", "false"],
    ["branch", "main"],
    ["enabled", "true"],
    ["full_name", "Léa Horton", "person"],
    ["reviewer", "Kim Harper", "person"],
    ["company", "Clover Bridge Ltd", "org"],
    ["username", "berry_738", "username"],
    ["email", "robin@clove.test", "email"],
    ["phone", "+48 601 234 567", "phone"],
    ["session_id", "beech534elm210", "secret"],
    ["password", "oak347Dusk!", "secret"],
    ["birth_date", "1987-04-15", "dob"],
    ["address", "River Road 29", "address"],
  ],
  confirm: [
    ["level", "debug"],
    ["count", "7"],
    ["state", "ready"],
    ["active", "false"],
    ["environment", "test"],
    ["valid", "true"],
    ["display_name", "Fiona Woods", "person"],
    ["author", "Jean Croft", "person"],
    ["organization", "Silver Falls GmbH", "org"],
    ["login", "cedar_951", "username"],
    ["email", "basil@birch.test", "email"],
    ["tel", "+49 151 23456789", "phone"],
    ["session", "fern632pine853", "secret"],
    ["password", "lake934Violet!", "secret"],
    ["dob", "1991-11-18", "dob"],
    ["address", "Copper Lane 71", "address"],
  ],
} as const;

const layouts = {
  explore: ["$: @", "$=@", "  $: '@'", '  $="@"', '  "$": "@"', "\t$: @", '  $: "@"', '  $ = "@"'],
  confirm: [
    "    $: @",
    "    $=@",
    "$: '@'",
    '$="@"',
    '\t"$": "@"',
    "\t$:\t@",
    '\t$: "@"',
    "  $ = '@'",
  ],
};

type Split = keyof typeof fields;
type Position = "first" | "second";
const pair = (split: Split, indices: [number, number, number], format: Position): PrecisionCase => {
  const [heading, layout, field] = indices;
  const [key, value, type] = fields[split][field]!;
  const pattern = layouts[split][layout]!;
  const inert = pattern.replace("$", "seq").replace("@", "74");
  const lines = [pattern.replace("$", key), inert];
  if (format === "second") lines.reverse();
  const eol = split === "explore" ? "\n" : "\r\n";
  const template = [headings[split][heading] + ":", ...lines].join(eol);
  const input = template.replace("@", value);
  const start = template.indexOf("@");
  const end = start + value.length;
  const controls = [{ start: 0, end: start }];
  if (end < input.length) controls.push({ start: end, end: input.length });
  return {
    id: [split, ...indices, format].join("/"),
    format,
    input,
    gold: type ? [{ start, end, type }] : [],
    controls,
  };
};

export const headingCases = (split: Split, position?: Position) => {
  const cases: PrecisionCase[] = [];
  for (const heading of headings[split].keys())
    for (const layout of layouts[split].keys())
      for (const field of fields[split].keys()) {
        const indices: [number, number, number] = [heading, layout, field];
        if (position !== "second") cases.push(pair(split, indices, "first"));
        if (position !== "first") cases.push(pair(split, indices, "second"));
      }
  return cases;
};
