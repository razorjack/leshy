const surnames = [
  "Price",
  "Powers",
  "Grant",
  "Lane",
  "Case",
  "Read",
  "Page",
  "Lock",
  "Cross",
  "Mills",
  "West",
  "Knight",
  "Park",
  "Lake",
  "Driver",
  "Field",
];
const ordinary = [
  "Haddad",
  "Bauer",
  "Mori",
  "Navarro",
  "Mateo",
  "Gruber",
  "Zhang",
  "Fontaine",
  "Cabrera",
  "Baran",
  "Dasgupta",
  "Kimura",
  "Madani",
  "Nyberg",
  "Okafor",
  "Acosta",
];
const businesses = [
  "Orange Press",
  "Flow Control",
  "Paper Trail",
  "Access Point",
  "High Priority",
  "Data Stream",
  "Cold Storage",
  "Quick Search",
  "Bridge Works",
  "Next Step",
  "Green Light",
  "Global Settings",
  "Table View",
  "Shared Drive",
  "Window Manager",
  "Customer Care",
];
const given = [
  "Aisha",
  "Luca",
  "Meera",
  "Dara",
  "Klara",
  "Hugo",
  "Ana",
  "Eli",
  "Amira",
  "Liam",
  "Mika",
  "Arun",
  "Ewa",
  "Milan",
  "Tara",
  "Nadia",
];

const layouts = [
  ["reference", "I spoke with @ yesterday about the outage."],
  ["reference", "Please tell @ to call us back."],
  ["technical", 'toolbar.addButton("@", onClick)'],
  ["technical", 'service="@" health=degraded'],
  ["ambiguous", "[08:45:12] @: ready to retry."],
  ["ambiguous", 'event={"source":"@","status":"pending"}'],
] as const;

const gaps = {
  blank: "\n\n",
  quote: "\r\n\r\nOn Tuesday at 08:40 the support team wrote:\r\n> ",
  trace: "\nError: timeout\n    at retry (tasks.ts:91:3)\n    at poll (tasks.ts:28:2)\n\n",
  long:
    "\n" +
    "[08:42:13] DEBUG retry pending, upstream queue is busy, backoff enabled\n".repeat(36) +
    "\n",
};

type Gap = keyof typeof gaps;
type Family = "surname" | "ordinary" | "business";
type Relation = "same" | "different" | "absent" | "competing";
type Role = (typeof layouts)[number][0];
type Range = { start: number; end: number };
type Condition = {
  family: Family;
  index: number;
  layout: number;
  gap: Gap;
  relation: Relation;
  first: boolean;
  matched: boolean;
};

export type Ticket = Condition & {
  id: string;
  input: string;
  alias: string;
  role: Role;
  declaration: Range;
  target: Range;
  local?: Range;
  cut: number;
};

const words = { surname: surnames, ordinary, business: businesses };
const field = (family: Family, index: number, competing: boolean) => {
  const alias = words[family][index]!;
  if (family === "business")
    return { key: "company", value: alias + (competing ? " Ltd" : " LLC") };
  const first = given[(index + (competing ? 5 : 0)) % given.length]!;
  return { key: "full_name", value: first + " " + alias };
};

const declaration = (family: Family, index: number, competing: boolean) => {
  const { key, value } = field(family, index, competing);
  const input = key + '="' + value + '"';
  const start = key.length + 2;
  return { input, range: { start, end: start + value.length } };
};

const shift = ({ start, end }: Range, offset: number) => ({
  start: start + offset,
  end: end + offset,
});

const ticket = (condition: Condition): Ticket => {
  const { family, index, layout, gap, relation, first, matched } = condition;
  const alias = words[family][index]!;
  const [role, template] = layouts[layout]!;
  const message = template.replace("@", alias);
  const remote = declaration(family, matched ? index : (index + 1) % words[family].length, false);
  const local = declaration(family, index, true);
  const hasLocal = relation === "competing";
  const header = relation === "absent" ? "" : "request=QX-34\n";
  const nearby = relation === "different" || hasLocal ? "request=QX-78\n" : header;
  const a = header + remote.input;
  const b = nearby + (hasLocal ? local.input + "\n" : "") + message;
  const spacer = gaps[gap];
  const input = first ? a + spacer + b : b + spacer + a;
  const aStart = first ? 0 : b.length + spacer.length;
  const bStart = first ? a.length + spacer.length : 0;
  const start = bStart + b.length - message.length + template.indexOf("@");
  return {
    ...condition,
    id: [
      family,
      index,
      layout,
      gap,
      relation,
      first ? "before" : "after",
      matched ? "match" : "other",
    ].join("/"),
    input,
    alias,
    role,
    declaration: shift(remote.range, aStart + header.length),
    local: hasLocal ? shift(local.range, bStart + nearby.length) : undefined,
    target: { start, end: start + alias.length },
    cut: first ? a.length : b.length,
  };
};

export const tickets = () => {
  const rows: Ticket[] = [];
  for (const gap of Object.keys(gaps) as Gap[]) {
    for (const family of Object.keys(words) as Family[]) {
      for (const index of words[family].keys()) {
        for (const layout of layouts.keys()) {
          for (const relation of ["same", "different", "absent", "competing"] as const) {
            for (const first of [true, false]) {
              for (const matched of [true, false])
                rows.push(ticket({ family, index, layout, gap, relation, first, matched }));
            }
          }
        }
      }
    }
  }
  return rows;
};
