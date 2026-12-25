import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

export interface Layout {
  id: string;
  names: [string, string, string];
  anchor: string;
  first: string;
  second: string;
  failed: string;
  follow: string;
}
export const development: Layout = {
  id: "dev",
  names: ["Rina Keppel", "Joel Elmont", "Dara Somer"],
  anchor: "Pager rotation: @@",
  first: 'opened_by="@@"',
  second: 'closed_by="@@"',
  failed: "Failed login for @@",
  follow: "Please ask @@ about this.",
};
export const families = ["handoff", "dispatch", "multilingual"];
export const panel = (family: string): Layout[] => {
  if (family === "dev") return [development];
  assert(families.includes(family));
  const file = new URL(family + ".json", import.meta.url);
  const items: Layout[] = JSON.parse(readFileSync(file, "utf8"));
  assert.equal(items.length, 24);
  for (const [i, item] of items.entries()) {
    assert.equal(item.id, family + String(i + 1).padStart(2, "0"));
    assert.equal(item.names.length, 3);
    for (const name of item.names) assert(/^[\p{L}\p{M}]+ [\p{L}\p{M}]+$/u.test(name), item.id);
    for (const part of [0, 1])
      assert.equal(new Set(item.names.map((n) => n.split(" ")[part])).size, 3);
    for (const template of [item.anchor, item.first, item.second, item.failed, item.follow]) {
      assert(!/[\r\n]/.test(template));
      assert.equal(template.split("@@").length, 2);
    }
  }
  return items;
};

export const last = (name: string) => name.split(/\s+/).at(-1)!;
export type Slot = { template: string; full: string; short: boolean };
export const record = (role: "A" | "B" | "C", slots: Slot[]) => {
  let input = "";
  const marks = slots.map(({ template, full, short }, i) => {
    const text = short ? last(full) : full;
    if (i) input += "\n";
    const start = input.length + template.indexOf("@@");
    input += template.replace("@@", text);
    return { start, end: start + text.length, full, short, text };
  });
  return { role, input, marks, templates: slots.map((s) => s.template) };
};
export type Ticket = ReturnType<typeof record>;
const slot = (template: string, full: string, short = false) => ({ template, full, short });
const choices = [0, 1] as const;
export const formats = ["full", "surname", "shared", "twins"] as const;
export const trials = (layout: Layout) => {
  const [x, y, z] = layout.names;
  const rows = [];
  for (const format of formats) {
    let partner = y;
    if (format === "shared") partner = y.split(" ")[0] + " " + last(x);
    if (format === "twins") partner = x;
    const short = format === "surname" || format === "shared";
    for (const order of choices) {
      const people = order ? [partner, x] : [x, partner];
      for (const fail of choices)
        for (const reply of choices) {
          const owner = people[fail]!;
          const a = record("A", [slot(layout.anchor, owner)]);
          const decoy = record("A", [slot(layout.anchor, z)]);
          const b = record("B", [
            slot(layout.first, people[0]!),
            slot(layout.second, people[1]!),
            slot(layout.failed, owner, short),
          ]);
          const c = record("C", [slot(layout.follow, people[reply]!, short)]);
          rows.push({ id: layout.id, format, order, fail, reply, a, decoy, b, c });
        }
    }
  }
  return rows;
};
export type Trial = ReturnType<typeof trials>[number];
export const salts = Array.from({ length: 8 }, (_, i) => "linkage-25-dec-" + i);
export const shipping = ["persistent", "incident", "document"] as const;
export const policies = [...shipping, "occurrence", "opaque", "opaqueIncident", "mask"] as const;
export type Policy = (typeof policies)[number];
export const namespace = (salt: string, policy: Policy, role: Ticket["role"], index = 0) => {
  if (policy === "occurrence") return [salt, role, index].join("/");
  if (role === "A" && ["incident", "document", "opaqueIncident"].includes(policy))
    return salt + "/roster";
  if (role === "C" && policy === "document") return salt + "/follow";
  return salt;
};
export const requestKey = (ticket: Ticket, salt: string) => JSON.stringify([salt, ticket.input]);
export const requests = (layouts: Layout[], salt: string) => {
  const unique = new Map<string, { input: string; overrides: { salt: string }; forget: boolean }>();
  for (const { a, decoy, b, c } of layouts.flatMap(trials)) {
    for (const ticket of [a, decoy, b, c])
      for (const policy of shipping) {
        const scoped = namespace(salt, policy, ticket.role);
        unique.set(requestKey(ticket, scoped), {
          input: ticket.input,
          overrides: { salt: scoped },
          forget: true,
        });
      }
  }
  return [...unique.values()];
};
