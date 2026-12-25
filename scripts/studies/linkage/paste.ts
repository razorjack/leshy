import assert from "node:assert/strict";
import { last, panel, record, trials, type Layout, type Ticket, type Trial } from "./panel.ts";

export const additional = ["first", "email", "fullLast", "fullEmail"] as const;
type Style = Trial["format"] | (typeof additional)[number];

const project = (name: string, style: Style, follow: boolean) => {
  if (style === "first") return name.split(" ")[0]!;
  if (style === "email" || (follow && style === "fullEmail"))
    return name.toLowerCase().replace(" ", ".") + "@lab.example";
  if (style === "surname" || style === "shared" || (follow && style === "fullLast"))
    return last(name);
  return name;
};
const lines = (ticket: Ticket) =>
  ticket.marks.map(({ text }, i) => ({ template: ticket.templates[i]!, full: text, short: false }));
const arrange = (row: Trial, style: Style) => {
  const actions = lines(row.b);
  const reply = lines(row.c);
  actions[2]!.full = project(row.b.marks[2]!.full, style, false);
  reply[0]!.full = project(row.c.marks[0]!.full, style, true);
  const b = record("B", actions);
  const c = record("C", reply);
  const joint = record("B", [...actions, ...reply]);
  const reverse = record("B", [...reply, ...actions]);
  assert.equal(joint.input, b.input + "\n" + c.input);
  assert.equal(reverse.input, c.input + "\n" + b.input);
  return {
    style,
    id: row.id,
    order: row.order,
    fail: row.fail,
    reply: row.reply,
    b,
    c,
    joint,
    reverse,
  };
};
export type Paste = ReturnType<typeof arrange>;
export const presentations = (layout: Layout) => {
  const rows = trials(layout);
  const base = rows.map((row) => arrange(row, row.format));
  return [
    ...base,
    ...additional.flatMap((style) =>
      rows.filter((r) => r.format === "full").map((row) => arrange(row, style)),
    ),
  ];
};
export const pasteBatch = (family: string, salt: string) => {
  const inputs = new Set<string>();
  for (const row of panel(family).flatMap(presentations)) {
    for (const { input } of [row.b, row.c, row.joint, row.reverse]) inputs.add(input);
  }
  return [...inputs].map((input) => ({ input, overrides: { salt }, forget: true }));
};
