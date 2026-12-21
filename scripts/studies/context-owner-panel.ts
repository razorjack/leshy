import type { Case } from "../climb/data.ts";

const names = [
  "Evelyn Lake",
  "Louis Branch",
  "Aaron Field",
  "Carol Page",
  "Gia Woods",
  "Bruno Vale",
  "Sara King",
  "Zofia Kowal",
  "Liv Dahl",
  "Noah Hayes",
  "Maja Wójcik",
  "Léo Marchand",
  "Ilona Horváth",
  "Ayşe Kaya",
  "Boris Ivanov",
  "Sofia Martínez",
  "Gaël Fontaine",
  "Andrea Rossi",
  "Emma Fischer",
  "Lotte Jansen",
  "Marit Berg",
  "Frederik Beck",
  "Nadia Koval",
  "María Fuentes",
];
const frames = [
  "with @\nrequested by @",
  "09:18 @ joined the call\n09:24 @ left",
  "Review by @\nSigned by @",
  "Waiting for @ to respond\nPlease ping @ again",
  "Access for @ was revoked\nEscalate to @",
  "Reported by @\nLast message from @",
];
const paints = {
  plain: ["", ""],
  magenta: ["\x1b[35m", "\x1b[35m"],
  indexed: ["\x1b[38;5;172m", "\x1b[32m"],
  nested: ["\x1b[1m\x1b[34m", "\x1b[4m\x1b[36m"],
};
const filler = Array.from({ length: 16 }, (_, i) => "trace poll attempt=" + i).join("\n");
export const ownerCases = (): Case[] => {
  const rows: Case[] = [];
  for (const [index, short] of names.entries()) {
    for (const name of [short, short.replace(" ", " Lou ")]) {
      for (const [layout, frame] of frames.entries()) {
        for (const [format, commands] of Object.entries(paints)) {
          const parts = frame.split("@");
          const styled = commands.map((command) => command + name + (command ? "\x1b[0m" : ""));
          const body = parts[0]! + styled[0]! + parts[1]! + styled[1]! + parts[2]!;
          for (const [placement, input] of [body, filler + "\n" + body].entries()) {
            const gold = [input.indexOf(name), input.lastIndexOf(name)].map((start) => ({
              start,
              end: start + name.length,
              type: "person",
            }));
            const id = [index, name.split(" ").length, layout, format, placement].join("/");
            rows.push({ id, input, format, gold });
          }
        }
      }
    }
  }
  return rows;
};
