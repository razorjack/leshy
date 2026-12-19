import type { PrecisionCase } from "./precision.ts";

const messages = {
  explore: [
    "FAIL src/records.spec.ts",
    "Test Suites: 3 failed, 8 passed, 11 total",
    "Warning  FailedScheduling  8s  default-scheduler",
    "HTTP/1.1 304 Not Modified",
    "[INFO] BUILD SUCCESS",
    "Step 2/5 : RUN npm install",
    "On branch main",
    "Changes not staged for commit:",
    "Traceback (most recent call last):",
    "PLAY RECAP ************",
    "Running as SYSTEM",
    "Finished: FAILURE",
    "Access Denied",
    "Permission denied (publickey).",
    "Compiling quick-sort v1.3.8 (/src/quick-sort)",
    "Error: Connection refused",
    "ERROR: duplicate key value violates unique constraint",
    "Expected: true",
    "Received: false",
    "Current Branch: main",
    "Request Timeout",
    "Network Error",
    "Job Queue: pending",
    "Build Target: pending",
  ],
  confirm: [
    "FAIL tests/reader.test.js",
    "Tests: 1 failed, 23 passed, 24 total",
    "Normal  Scheduled  2m  default-scheduler",
    "HTTP/2 403 Forbidden",
    "[ERROR] BUILD FAILURE",
    "Step 3/7 : COPY . .",
    "On branch master",
    "Changes to be committed:",
    "TypeError: expected a string",
    "PLAY RECAP *****************************",
    "Started by timer",
    "Finished: SUCCESS",
    "Permission Denied",
    "Authentication failed: Invalid credentials",
    "Checking tree-reader v2.4.0 (/app/tree-reader)",
    "Error: Address already in use",
    'ERROR: relation "widgets" does not exist',
    "Expected: null",
    "Received: undefined",
    "Current Branch: develop",
    "Gateway Timeout",
    "Server Error",
    "Server Status: pending",
    "Build Target: failed",
  ],
};

// The vertical bar marks a possible change of style within a single value.
const values = {
  explore: [
    ["status", "Access| Denied"],
    ["button", "Open| File"],
    ["actor", "Build| Worker"],
    ["reviewer", "Unass|igned"],
    ["full_name", "Marta| Viera", "person"],
    ["reviewer", "Jakub| Novak", "person"],
    ["company", "Meadow| Ridge Ltd", "org"],
    ["customer", "Open| Table", "org"],
    ["email", "amanda|@spring.test", "email"],
    ["username", "daisy|lark87", "username"],
    ["phone", "+48 601| 234 567", "phone"],
    ["session", "fawn738|meadow53", "token"],
    ["address", "Baker| Street 32", "address"],
  ],
  confirm: [
    ["level", "Service| Unavailable"],
    ["caption", "View| Report"],
    ["owner", "Queue| Watcher"],
    ["assignee", "Not| Assigned"],
    ["name", "Léonie| Ricci", "person"],
    ["author", "Julian| Banks", "person"],
    ["organization", "Willow| River GmbH", "org"],
    ["vendor", "Active| Projects", "org"],
    ["email", "miranda|@valley.test", "email"],
    ["user", "olive|fern63", "username"],
    ["tel", "+49 151| 23456789", "phone"],
    ["session_id", "amber457|pine608", "token"],
    ["address", "Maple| Road 17", "address"],
  ],
} as const;

const frames = {
  explore: ["$\n@=~", "⚙ $\r\n@:\t~", '$\n"@":"~"', '[debug] @="~"\n$'],
  confirm: ["@=~\r\n$", "🚦 $\n@: ~", "$\r\n@='~'", "[info] @='~'\r\n$"],
};

type Split = keyof typeof values;
const styles = ["plain", "message", "key", "value", "inside"] as const;
type Style = (typeof styles)[number];
const paint = (text: string, split: Split) =>
  split === "explore" ? "\x1b[1;31m" + text + "\x1b[0m" : "\x1b[38;5;45m" + text + "\x1b[m";

const render = (split: Split, indices: [number, number, number], style: Style): PrecisionCase => {
  const [message, frame, field] = indices;
  const [key, markedValue, type] = values[split][field]!;
  const [left, right] = markedValue.split("|") as [string, string];
  const color = (text: string, section: Style) => (style === section ? paint(text, split) : text);
  const template = frames[split]
    [frame]!.replace("$", color(messages[split][message]!, "message"))
    .replace("@", color(key, "key"));
  const value = color(color(left, "inside") + right, "value");
  const input = template.replace("~", value);
  const start = template.indexOf("~") + value.indexOf(left);
  const middle = template.indexOf("~") + value.indexOf(right, value.indexOf(left) + left.length);
  const end = middle + right.length;
  const gold = [];
  if (type) {
    if (style === "inside")
      gold.push({ start, end: start + left.length, type }, { start: middle, end, type });
    else gold.push({ start, end, type });
  }
  const controls = [];
  let cursor = 0;
  for (const mark of gold) {
    if (cursor < mark.start) controls.push({ start: cursor, end: mark.start });
    cursor = mark.end;
  }
  if (cursor < input.length) controls.push({ start: cursor, end: input.length });
  return { id: [split, ...indices, style].join("/"), format: style, input, gold, controls };
};

export const terminalCases = (split: Split) => {
  const cases: PrecisionCase[] = [];
  for (const message of messages[split].keys())
    for (const frame of frames[split].keys())
      for (const field of values[split].keys())
        for (const style of styles) cases.push(render(split, [message, frame, field], style));
  return cases;
};
