import type { PrecisionCase } from "./precision.ts";

// Vary where styling starts and ends while keeping the syntax and data
// identical. Braces mark the symbol. A tilde marks the adjacent field.
const templates = [
  "SELECT {x.@::varchar(128)} AS display FROM records\n~",
  "SELECT COUNT({@::bigint}) FROM deliveries\n~",
  "SELECT {@::uuid} FROM event_log WHERE active = false\n~",
  "Performing {#::ImportJob} (Job ID: 93-217) from Inline(default)\n~",
  "Performed {#::Outbox::SendJob} (Job ID: 61-329) in 47ms\n~",
  "trace: {#::Renderer.apply}(~, run: true)",
  "trace: {#::Queued.publish}(id: 44, ~)",
  "return {#::Client::submit}(~, true);",
];
const keys = [
  "Address",
  "City",
  "Company",
  "Email",
  "Login",
  "Name",
  "Password",
  "Phone",
  "Secret",
  "Street",
  "Token",
  "Username",
];
const values = [
  ["id", "86", ""],
  ["retry", "false", ""],
  ["full_name", "Alma Novak", "person"],
  ["password", "dune6fern", "password"],
  ["city", "Katowice", "address"],
  ["company", "Topaz Grove", "org"],
  ["email", "cam@cloud.test", "email"],
  ["token", "wool7x31", "token"],
  ["phone", "8391526", "phone"],
  ["username", "dusk_line", "username"],
  ["id", "44051401359", "pesel"],
] as const;
const placements = ["plain", "prefix", "symbol", "statement"] as const;
type Placement = (typeof placements)[number];

const paint = (prefix: string, symbol: string, suffix: string, placement: Placement) => {
  const opening = "\x1b[38;5;112m";
  const reset = "\x1b[0m";
  const text = prefix + symbol + suffix;
  if (placement === "plain") return { text, start: prefix.length };
  if (placement === "prefix")
    return {
      text: opening + prefix + reset + symbol + suffix,
      start: opening.length + prefix.length + reset.length,
    };
  if (placement === "symbol")
    return {
      text: prefix + opening + symbol + reset + suffix,
      start: prefix.length + opening.length,
    };
  return { text: opening + text + reset, start: opening.length + prefix.length };
};

const render = (indices: [number, number, number], placement: Placement): PrecisionCase => {
  const [layout, label, field] = indices;
  const key = keys[label]!;
  const [name, value, type] = values[field]!;
  const template = templates[layout]!.replace("@", key.toLowerCase()).replace("#", key);
  const [prefix, symbol, suffix] = template.split(/[{}]/);
  const line = paint(prefix!, symbol!, suffix!, placement);
  const literal = type ? '"' + value + '"' : value;
  const input = line.text.replace("~", name + ": " + literal);
  const start = input.lastIndexOf(value);
  return {
    id: ["terminal-symbols", ...indices, placement].join("/"),
    format: placement,
    input,
    gold: type ? [{ type, start, end: start + value.length }] : [],
    controls: [{ start: line.start, end: line.start + symbol!.length }],
  };
};

export const terminalSymbolCases = () => {
  const rows: PrecisionCase[] = [];
  for (const layout of templates.keys())
    for (const label of keys.keys())
      for (const field of values.keys())
        for (const placement of placements) rows.push(render([layout, label, field], placement));
  return rows;
};

// Split an annotation when color begins inside it. Measure the original
// text independently of the SGR commands, as in the other terminal cases.
const suffixCase = (row: PrecisionCase, position: number): PrecisionCase => {
  const opening = "\x1b[31m";
  const { input, gold, controls } = row;
  const move = <T extends { start: number; end: number }>(range: T) => {
    if (range.end <= position) return [range];
    const shifted = {
      ...range,
      start: Math.max(range.start, position) + opening.length,
      end: range.end + opening.length,
    };
    if (range.start >= position) return [shifted];
    return [{ ...range, end: position }, shifted];
  };
  let format = "other";
  if (position === input.indexOf("::") + 1) format = "betweenColons";
  if (gold.some((mark) => mark.start < position && position < mark.end)) format = "insideValue";
  return {
    id: row.id + "/" + position,
    format,
    input: input.slice(0, position) + opening + input.slice(position) + "\x1b[0m",
    gold: gold.flatMap(move),
    controls: controls.flatMap(move),
  };
};

export const terminalSuffixCases = () => {
  const results: PrecisionCase[] = [];
  for (const row of terminalSymbolCases()) {
    if (row.format !== "plain") continue;
    for (let i = 0; i < row.input.length; i++) results.push(suffixCase(row, i));
  }
  return results;
};
