import type { PrecisionCase } from "./precision.ts";
import { coverageDelta, touchedControl, type ControlledCase } from "./coverage-delta.ts";

const controls = [
  "09:06:37 Connection reset: reconnecting",
  "[13:15] Queue Manager: drain completed",
  'WARN retry=2 action="Refresh Table" result="Access denied"',
  "SELECT login::text AS label FROM sessions;",
  "id,owner,summary\r\n8,Build Runner,Download Log",
  "trace: User::Import.preview(limit: 5)",
  "HTTP/2 403 Forbidden\r\nCache-Control: no-store",
  'role=menuitem aria-label="Close Window" disabled=false',
  "ValidationError: Missing parameter\n  at Queue.push (queue.ts:71:4)",
  "diff --git a/debug.log b/debug.log\n- state: queued\n+ state: complete",
  "✔ Build completed in 42s",
  'payload="{\\"actor\\":\\"Job Scheduler\\",\\"status\\":\\"Task completed\\"}"',
  "2026-03-19T10:27:04Z WARN connection timed out",
  "ref: refs/heads/release-42",
  "Waiting for rollout to finish: 3 of 4 replicas are ready",
  "\x1b[36mPerforming Mail::DigestJob (Job ID: 37-29)\x1b[0m",
  "compiler: error TS2322: Type 'string' is not assignable to type 'number'.",
  "Erreur: Permission refusée",
  "Status: Połączenie przerwane",
  "Job failed: exit code 1",
];

const records = [
  ["person", "Maren Stein", "Escalation was routed to ~ on Tuesday."],
  ["person", "Nadia Berry", "[16:08] ~: checking the worker"],
  ["person", "Michał Wrona", 'record={"full_name":"~"}'],
  ["person", "Nina Cook", "Change accepted by ~."],
  ["person", "Asha Rao", "commit message\nCo-authored-by: ~"],
  ["person", "Hugo Sá", 'reviewer="~" stage=verify'],
  ["person", "Sofia Abel", 'Queue::Move.perform(user_name: "~")'],
  ["person", "Joan Chase", "contact_name;updated\n~;false"],
  ["org", "Winter Draft", 'client_company="~"'],
  ["org", "Page Turner", "supplier: ~"],
  ["org", "Remote Help", '{"company":"~","plan":"gold"}'],
  ["org", "Burnt Orange GmbH", "Missing tenant for ~."],
  ["org", "Nightingale & Fox", 'vendor="~" currency=EUR'],
  ["secret", "ember7timber", 'password: "~"'],
  ["secret", "north5ice", "Authorization: Bearer ~"],
  ["username", "cloud_wing", "/Users/~/build/out.log"],
  ["email", "ivy@oak.test", "notify=~&urgent=1"],
  ["pesel", "44051401359", 'params = { id: "~" }'],
  ["phone", "6198254", 'contact_phone="~"'],
  ["city", "Białystok", "city: ~"],
] as const;

const sensitive = (index: number): PrecisionCase => {
  const [type, value, template] = records[index]!;
  const start = template.indexOf("~");
  const input = template.replace("~", value);
  return {
    id: "data/" + index,
    format: "data",
    input,
    gold: [{ type, start, end: start + value.length }],
    controls: [],
  };
};

const pair = (control: number, data: PrecisionCase, first: boolean): PrecisionCase => {
  const message = controls[control]!;
  const parts = first ? [message, data.input] : [data.input, message];
  const offset = parts[0]!.length + 2;
  const start = first ? 0 : offset;
  const shift = first ? offset : 0;
  const format = first ? "control-first" : "control-last";
  return {
    id: format + "/" + control + "/" + data.id,
    format,
    input: parts.join("\n\n"),
    gold: data.gold.map((mark) => ({
      type: mark.type,
      start: mark.start + shift,
      end: mark.end + shift,
    })),
    controls: [{ start, end: start + message.length }],
  };
};

export const bundleCases = () => {
  const standalone: PrecisionCase[] = controls.map((input, index) => ({
    id: "control/" + index,
    format: "control",
    input,
    gold: [],
    controls: [],
  }));
  const items = records.map((_, index) => sensitive(index));
  const rows = [...standalone, ...items];
  for (const [index, input] of controls.entries()) {
    for (const [second, other] of controls.entries()) {
      if (index === second) continue;
      rows.push({
        id: "clean/" + index + "/" + second,
        format: "clean",
        input: input + "\n\n" + other,
        gold: [],
        controls: [],
      });
    }
    for (const item of items) rows.push(pair(index, item, true), pair(index, item, false));
  }
  return rows;
};

// Every mixed row contains one previously scored record and one control.
// Compare the exact same marked offsets before and after concatenation.
export const bundleReport = () => {
  const alarms = new Map<string, boolean>();
  type Span = { sourceStart: number; sourceEnd: number };
  const isolated = new Map<string, { start: number; spans: Span[] }>();
  const totals = {
    mixed: 0,
    newControlHits: 0,
    resolvedControlHits: 0,
    losses: 0,
    gains: 0,
    lost: 0,
    gained: 0,
  };
  const record = (row: ControlledCase, spans: Span[]) => {
    if (row.format === "control") {
      alarms.set(row.id, spans.length > 0);
      return;
    }
    if (row.format === "clean") return;
    const start = row.gold[0]!.start;
    if (row.format === "data") {
      isolated.set(row.id, { start, spans });
      return;
    }
    const [, control, , data] = row.id.split("/");
    const previous = isolated.get("data/" + data);
    const alarm = alarms.get("control/" + control);
    if (!previous || alarm === undefined) throw new Error("Missing isolated example");
    const hit = touchedControl(row, spans);
    totals.mixed++;
    if (hit && !alarm) totals.newControlHits++;
    if (!hit && alarm) totals.resolvedControlHits++;
    const shift = start - previous.start;
    const aligned = previous.spans.map(({ sourceStart, sourceEnd }) => ({
      sourceStart: sourceStart + shift,
      sourceEnd: sourceEnd + shift,
    }));
    const { lost, gained } = coverageDelta(row, aligned, spans);
    if (lost) totals.losses++;
    if (gained) totals.gains++;
    totals.lost += lost;
    totals.gained += gained;
  };
  return { record, summary: () => totals };
};
