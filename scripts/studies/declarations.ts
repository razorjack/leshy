import type { PrecisionCase } from "./precision.ts";

const schemas = {
  explore: {
    interface: "interface Contact { id: number; $k: string; }",
    alias: "type Entry = { $k: string, active: boolean }",
    diagnostic: "error TS2322: Type '{ $k: string; }' is not assignable to type 'Entry'.",
    argument: "function read($k: string, retry: boolean) {}",
    graphql: "type Profile { id: ID! $k: String! }",
    input: "input FormInput { $k: String }",
    rust: "struct Row { $k: String, ok: bool }",
    proto: "message Person { string $k = 1; bool active = 2; }",
    model: "class Account(BaseModel):\n    $k: str\n    active: bool",
    optional: "class Record(BaseModel):\n    $k: Optional[str] = None",
    validator: "const item = z.object({ $k: z.string().optional() });",
    column: "class Profile(Base):\n    $k = Column(String(72))",
  },
  confirm: {
    interface: "export interface Payload {\n  readonly $k: string;\n}",
    alias: "export type EventData = { active: boolean; $k: string | null }",
    diagnostic: "TS2345: Argument of type '{ $k: string; id: number; }' is not assignable.",
    argument: "async function submit(id: number, $k: string) { return id; }",
    graphql: "type AccountRecord {\n  $k: String!\n  enabled: Boolean\n}",
    input: "input CreateAccount {\n  enabled: Boolean!\n  $k: String\n}",
    rust: "pub struct Client {\n pub $k: Option<String>,\n}",
    proto: "message AccountRecord {\n optional string $k = 19;\n}",
    model: "class Profile(pydantic.BaseModel):\n    $k: str",
    optional: "@dataclass\nclass Member:\n    $k: str | None = None",
    validator: "const record = z.object({ enabled: z.boolean(), $k: z.string().nullable() })",
    column: "class Account(Base):\n    $k = Column(String, nullable=False)",
  },
};

const initializers = {
  explore: {
    ts: 'const $k: string = "$v";',
    kotlin: 'val $k: String = "$v"',
    rust: 'let $k: &str = "$v";',
    graphql: 'input FormInput { $k: String = "$v" }',
    python: 'class Entry(BaseModel):\n    $k: str = "$v"',
    argument: 'function audit($k: string = "$v") {}',
    proto: 'message Entry { optional string $k = 1 [default = "$v"]; }',
    data: '{"$k":"$v"}',
    sentinel: '{"$k":"string"}',
  },
  confirm: {
    ts: "export let $k: string = '$v';",
    kotlin: 'var $k: String? = "$v"',
    rust: 'let mut $k: &str = "$v";',
    graphql: 'input Settings {\n  $k: String! = "$v"\n}',
    python: "class Example(BaseModel):\n    $k: Optional[str] = '$v'",
    argument: "function create(id: number, $k: string = '$v') { return id; }",
    proto: 'message Body {\n  optional string $k = 4 [default="$v"];\n}',
    data: "$k = '$v'",
    sentinel: "$k = 'str'",
  },
};

type Split = keyof typeof schemas;
const fields = [
  ["username", "username", "piper73", "forest_7"],
  ["user", "username", "flora12", "alex91"],
  ["email", "email", "rose@leaf.test", "ivy@fern.test"],
  ["phone", "phone", "3176021", "8126473"],
  ["city", "city", "Łowicz", "Toulouse"],
  ["full_name", "person", "Mira Dale", "Karim Wójcik"],
  ["last_name", "person", "Nasser", "Lange"],
  ["company", "org", "Winter Isle", "Pine Shore"],
  ["token", "token", "plum9k7", "lakef378"],
  ["password", "password", "mint7q4", "aster84"],
  ["api_key", "api-key", "cedar8a", "petal77"],
  ["address", "address", "47 Willow Lane", "8 Pearl Road"],
] as const;

const frames = [
  "$body",
  "file: profile, line: 42\n$body\n",
  "@@ -8,2 +8,3 @@\n+ $body",
  "Source excerpt\n$body\nEnd of excerpt",
  "WARN schema mismatch\n$body\ncode=400",
  "🧰\r\n$body\r\n",
];

const render = (
  id: string,
  format: string,
  input: string,
  mark?: { value: string; type: string },
) => {
  const row: PrecisionCase = { id, format, input, gold: [], controls: [] };
  if (!mark) {
    row.controls.push({ start: 0, end: input.length });
    return row;
  }
  const start = input.indexOf(mark.value);
  const end = start + mark.value.length;
  row.gold.push({ start, end, type: mark.type });
  if (start > 0) row.controls.push({ start: 0, end: start });
  if (end < input.length) row.controls.push({ start: end, end: input.length });
  return row;
};

// Hold the declaration fixed and move an actual value to either side.
// Initializers put the value directly after the type or field number.
export const declarationCases = (split: Split) => {
  const rows: PrecisionCase[] = [];
  for (const [key, type, first, second] of fields) {
    const value = split === "explore" ? first : second;
    const data = JSON.stringify({ [key]: value });
    for (const [index, frame] of frames.entries()) {
      const prefix = [split, key, index].join("/");
      const wrap = (template: string) =>
        frame.replace("$body", template.replace("$k", key).replace("$v", value));
      for (const [format, template] of Object.entries(schemas[split])) {
        const input = wrap(template);
        const id = prefix + "/" + format;
        rows.push(render(id + "/clean", format, input));
        rows.push(render(id + "/before", format, data + "\n" + input, { value, type }));
        rows.push(render(id + "/after", format, input + "\n" + data, { value, type }));
      }
      for (const [kind, template] of Object.entries(initializers[split])) {
        const format = "init-" + kind;
        const literal = split === "explore" ? "string" : "str";
        const mark = { value: kind === "sentinel" ? literal : value, type };
        rows.push(render(prefix + "/" + format, format, wrap(template), mark));
      }
    }
  }
  return rows;
};
