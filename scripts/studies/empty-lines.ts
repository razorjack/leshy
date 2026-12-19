import type { PrecisionCase } from "./precision.ts";

const fields = {
  development: [
    ["full_name", "Ada Jones", "person"],
    ["reviewer", "Maëlle Seguin", "person"],
    ["firstName", "Tobias", "person"],
    ["profile.last_name", "Müller", "person"],
    ["company", "Meadow Run Ltd", "org"],
    ["email", "ira@spring.test", "email"],
    ["phone", "2025550132", "phone"],
    ["dob", "1987-04-15", "dob"],
    ["username", "fawn_732", "username"],
    ["address", "River Road 29", "address"],
    ["city", "London", "city"],
    ["session_id", "fern632pine853", "secret"],
    ["password", "oak347Dusk!", "secret"],
    ["id", "44051401359", "pesel"],
    ["state", "ready", ""],
    ["service_name", "Image Worker", ""],
    ["attempt", "17", ""],
    ["full_name_status", "not set", ""],
    ["phone_type", "mobile", ""],
    ["branch", "main", ""],
  ],
  transfer: [
    ["displayName", "Tessa Silva", "person"],
    ["assignee", "Léon Dupont", "person"],
    ["given_name", "Mara", "person"],
    ["contact.lastName", "Kováč", "person"],
    ["organization", "Blossom Valley GmbH", "org"],
    ["mail", "leon@rock.test", "email"],
    ["tel", "2025550198", "phone"],
    ["birth_date", "1993-07-14", "dob"],
    ["login", "cedar_951", "username"],
    ["street", "Silver Lane", "street"],
    ["zip_code", "90210", "postcode"],
    ["token", "pearl732coast599", "secret"],
    ["passphrase", "Fog377Willow", "secret"],
    ["pesel", "02070803628", "pesel"],
    ["mode", "sync", ""],
    ["queue_name", "Media Processor", ""],
    ["retries", "9", ""],
    ["address_label", "mailing", ""],
    ["password_changed_at", "yesterday", ""],
    ["environment", "staging", ""],
  ],
} as const;

const parents = {
  development: ["Reason", "details", "log", "notes", "trace_id", "user", "password", "token"],
  transfer: [
    "comment",
    "context",
    "WARN",
    "previous",
    "order_id",
    "customer",
    "session_id",
    "secret",
  ],
};
const layouts = {
  bare: "$=@",
  quote: '$="@"',
  spaced: "$ = '@'",
  colon: "$: @",
  json: '"$": "@"',
  arrow: ':$ => "@"',
};
const separators = { equal: "=", colon: ":", arrow: " =>" };
const breaks = ["\n", "\r\n  ", " \n\t", "\n\n"];

type Split = keyof typeof fields;
type Sample = (typeof fields)[Split][number];
const render = (sample: Sample, index: number, split: Split) => {
  const [key, value, type] = sample;
  const rows: PrecisionCase[] = [];
  for (const [layout, template] of Object.entries(layouts)) {
    const field = template.replace("$", key).replace("@", value);
    for (const [parent, label] of parents[split].entries()) {
      for (const [operator, separator] of Object.entries(separators)) {
        for (const [style, gap] of breaks.entries()) {
          const input = label + separator + gap + field + "\nseq=17";
          const start = label.length + separator.length + gap.length + field.indexOf(value);
          const kind = type ? "marked" : "clean";
          const id = [split, kind, index, layout, parent, operator, style].join("/");
          const controls = type
            ? [
                { start: 0, end: start },
                { start: start + value.length, end: input.length },
              ]
            : [];
          const gold = type ? [{ start, end: start + value.length, type }] : [];
          rows.push({ id, input, format: operator + "/" + layout, gold, controls });
        }
      }
    }
  }
  return rows;
};

export const emptyLines = (split: Split) =>
  fields[split].flatMap((sample, index) => render(sample, index, split));

// Here the entire continuation is a sensitive value even when it also
// looks like a field.
const continuations = (values: string[]) => {
  const rows: PrecisionCase[] = [];
  for (const [index, value] of values.entries()) {
    for (const parent of ["password", "token", "secret", "session_id"]) {
      for (const [operator, separator] of Object.entries(separators)) {
        for (const [style, gap] of breaks.entries()) {
          const prefix = parent + separator + gap;
          const input = prefix + value + "\nseq=17";
          const start = prefix.length;
          const id = ["continuation", index, parent, operator, style].join("/");
          rows.push({
            id,
            input,
            format: operator,
            gold: [{ start, end: start + value.length, type: "secret" }],
            controls: [],
          });
        }
      }
    }
  }
  return rows;
};

export const continuationValues = () =>
  continuations([
    "state=ready",
    "count=13",
    "name=Bee",
    "full_name=Sky",
    "mode=sync",
    "branch=main",
    "john:next",
    "api_key=plum62",
  ]);

// Follow-up after a regression test exposed a preserve rule inside a
// password. Reuse the same parents, separators and line breaks.
export const preservedContinuations = () =>
  continuations([
    "id=alice",
    "user_id=Delta33",
    "uuid=maple377",
    "order_id=4918",
    "timestamp=2025-01-01",
    "created_at=2025-01-01",
    "host=demo.example",
    "ip=127.0.0.1",
  ]);
