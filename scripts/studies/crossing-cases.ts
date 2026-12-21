import type { Case } from "../climb/data.ts";

const names = [
  "Anna Kowalska",
  "Kenji Mori",
  "Diana Lotz",
  "Miguel Rivas",
  "Marcel Le Roy",
  "Sara Al Noor",
  "João da Silva",
  "Aya Bint Omar",
  "Anne Van Der Meer",
  "Jules De La Tour",
  "Олег Новак",
  "Λήδα Νικολάου",
  "李 雷",
  "سارة أحمد",
  "Jin-Ho Park",
  "Marta O’Neill",
];

const frames = [
  ["pipe", "analyst | ~ | idle", "extension | ~ | idle"],
  ["table", "│ Operator │ ~ │ ok │", "│ Plugin │ ~ │ ok │"],
  ["arrow", "Assigned to ~ → active", "Switched to ~ → active"],
  ["quote", 'recipient "~" was removed', 'palette "~" was removed'],
  ["chat", "[11:06] ~: please retry", "[11:06] theme ~: invalid color"],
  ["csv", "employee,~,en,ready", "module,~,en,ready"],
  ["json", '{"person":"~","active":true}', '{"widget":"~","active":true}'],
  ["path", "imported by ~ from disk", "imported via ~ from disk"],
] as const;

// Move one redundant SGR command at a time across the record. The visible
// record stays fixed. Adjacency can merge the reset with the first word.
export const crossingCases = (): Case[] => {
  const rows: Case[] = [];
  for (const [frame, positive, control] of frames)
    for (const [index, name] of names.entries())
      for (const [role, template] of [positive, control].entries())
        for (const adjacent of [false, true])
          for (let depth = adjacent ? 1 : 0; depth <= 4; depth++) {
            const reset = "\x1b[0m";
            const commands = reset.repeat(depth);
            const prefix = adjacent ? " " + commands : commands + " ";
            const input = prefix + template.replace("~", name) + reset.repeat(4 - depth);
            const start = input.indexOf(name);
            const gold = role ? [] : [{ start, end: start + name.length, type: "person" }];
            rows.push({
              input,
              gold,
              format: (adjacent ? "adjacent" : "spaced") + depth,
              id: [frame, index, role, depth, +adjacent].join("/"),
            });
          }
  return rows;
};
