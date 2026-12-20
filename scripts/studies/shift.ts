import type { Case } from "../climb/data.ts";

export const shiftSubjects = [
  ["Erik Møller", "Start Session"],
  ["María Belén", "Host Settings"],
  ["Lucie Svobodová", "Runtime Trace"],
  ["Ari Saarinen", "Path Finder"],
  ["Józef Mrozek", "Close Window"],
  ["Nika Petrović", "Build Monitor"],
  ["Matías Fuentes", "Vault Reader"],
  ["Anne-Marie Voss", "Disk Usage"],
  ["Emese Szabó", "Cancel Job"],
  ["Leo Lane", "Switch Plan"],
  ["Vũ Thị Mai", "Request Queue"],
  ["Надія Сокіл", "Restart Runtime"],
  ["สุนิสา จันทร์ดี", "Stream Reader"],
  ["Δήμητρα Ράλλη", "Open Document"],
  ["حسن أمير", "Remove Item"],
  ["李 寧", "Build Workspace"],
  ["Ji-woo Han", "Make Public"],
  ["Елена Стоянова", "Night Shift"],
  ["Ivo Šíma", "Edit Buffer"],
  ["Róisín Ó Briain", "Shared Storage"],
  ["Guðrún Jónsdóttir", "Remote Access"],
  ["Mina Saeed", "Service Account"],
  ["Eli Waters", "Soft Reset"],
  ["Büşra Akın", "Worker Pool"],
] as const;
const layouts = [
  ["note", "Last ticket was filed by ~ (urgent).", "Last operation was ~ (deferred)."],
  ["channel", "09:37 | ~ › was the patch reverted?", "09:37 | ~ › skipped due to timeout"],
  ["pair", "escalation -> ~ -> accepted", "workflow -> ~ -> stopped"],
  ["pipe", "staff | ~ | 4 pending", "toolbar | ~ | 4 actions"],
  ["record", 'case { raisedBy: "~" }', 'option { caption: "~" }'],
  ["polish", "Dołączył użytkownik ~.", "Wybrano narzędzie ~."],
  ["german", "Beitrag von ~ wurde entfernt.", "Menüpunkt ~ wurde entfernt."],
  ["bare", "Participants\n~\n---", "Panels\n~\n---"],
] as const;

const paint = (text: string) => "\x1b[36m" + text + "\x1b[0m";
const formats = ["plain", "line", "value", "prefix", "first"] as const;
const render = (layout: string, value: string, style: (typeof formats)[number]) => {
  const [before, after] = layout.split("~") as [string, string];
  if (style === "line") return paint(before + value + after);
  if (style === "prefix") return paint(before) + value + after;
  if (style === "value") return before + paint(value) + after;
  if (style === "first") return before + value.replace(/^\S+/, paint) + after;
  return before + value + after;
};

const context = (index: number) =>
  Array.from(
    { length: 24 },
    (_, i) =>
      ["[io]", "[net]", "[fs]"][(i + index) % 3] +
      " waiting for slot " +
      (i + 1) +
      " at tick " +
      (i * 37 + index),
  );

export const shiftCases = () => {
  const rows: Case[] = [];
  for (const [position, line] of [
    ["short", 0],
    ["early", 3],
    ["late", 21],
  ] as const) {
    for (const [index, pair] of shiftSubjects.entries()) {
      const lines = position === "short" ? [] : context(index);
      for (const [layout, positive, clean] of layouts) {
        for (const [role, value] of pair.entries()) {
          for (const style of formats) {
            const record = render(role ? clean : positive, value, style);
            const input = [...lines.slice(0, line), record, ...lines.slice(line)].join("\n");
            const parts =
              style === "first"
                ? [value.split(" ")[0]!, value.slice(value.indexOf(" ") + 1)]
                : [value];
            let cursor = 0;
            const gold = role
              ? []
              : parts.map((part) => {
                  const start = input.indexOf(part, cursor);
                  if (start < 0) throw Error("Missing name");
                  cursor = start + part.length;
                  return { start, end: cursor, type: "person" };
                });
            rows.push({
              id: [position, index, layout, role, style].join("/"),
              input,
              format: style,
              gold,
            });
          }
        }
      }
    }
  }
  return rows;
};
