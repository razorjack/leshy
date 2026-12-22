import { fieldsFor, render } from "../benchmark/corpus.ts";
import { development } from "../race/corpus.ts";
import { examples } from "../worker/work.ts";
import type { Case } from "../climb/data.ts";

const names = [
  "Anaïs Bąk",
  "Jean-Luc D’Arcy",
  "Ada Mańka",
  "Léon Wu",
  "Noe\u0308l Berg",
  "Søren Łukasz",
];
const padding = (words: number) =>
  Array.from(
    { length: words },
    (_, i) => ["read", "done", "open", "new", "log", "end"][i % 6],
  ).join(" ");

const templates = (i: number) => {
  const edge = 235 + (i % 24);
  const lines = Array.from(
    { length: 24 + (i % 12) },
    (_, j) => "sync " + j + " job=" + (i + j) + " node ready",
  ).join("\r\n");
  return {
    short: "reopen → {name}",
    ansi: "\x1b[36mowner\x1b[0m=\x1b[1m{name}\x1b[0m :: {org}\r\n\x1b[33mretry\x1b[0m",
    adjacent: "🧭🪵" + i + "\t<{name}>|{org}… {address}!\r\n",
    escaped: JSON.stringify({
      error: JSON.stringify({ user: "{name}", org: "{org}", email: "{email}" }),
    }),
    unicode: "担当者「{name}」\u200b ↪ {org} 🛰️\n\tŁódź/Δ " + i + " „{name}”",
    edge: padding(edge) + " {name} " + padding(13) + " {org}",
    bridge: padding(edge - 40) + " {name} {org}\n" + padding(60) + " {name}\n",
    tail: lines + "\n  owner: {name} / {org}\r\n" + lines + "\r\n{email}",
    wide:
      "task " + i + " {upper}\n" + padding(430 + (i % 16)) + " {spaced} " + padding(45) + " {org}",
    chatter: "[12:04] {name}: ping?\r\n[12:05] agent: yes\r\n[12:06] {name}: {address} 🫶🏽",
    code:
      "\x1b[31mTraceback\x1b[0m\n" +
      padding(i % 64) +
      "\n  File \"jobs.py\"\nDenied('{name}', '{org}')",
    clean:
      "👨‍💻 [queue] #" +
      i +
      "\t\x1b[32mMessage Broker\x1b[0m\u00a0 | Feature Toggle | Order Service\n",
  };
};

export const stress = (): Case[] =>
  Array.from({ length: 48 }, (_, i) => {
    const fields = fieldsFor((["en", "pl", "de"] as const)[i % 3]!, 230000 + i);
    fields.name = names[i % names.length]!;
    fields.upper = fields.name.toUpperCase();
    fields.spaced = fields.name.toLowerCase().replaceAll(" ", "   ");
    return Object.entries(templates(i)).map(([format, template]) => ({
      id: "cuda-" + i + "-" + format,
      format,
      ...render(template, fields),
    }));
  }).flat();

// The classifier keeps 222 content tokens from its first window, then
// 190 per interior window. " log" occupies one pinned Nym token.
const boundary = (): Case[] =>
  Array.from({ length: 192 }, (_, i) => {
    const fields = fieldsFor((["de", "en", "pl"] as const)[i % 3]!, 341000 + i);
    const examples: Case[] = [];
    const add = (format: string, template: string) => {
      examples.push({ id: "join-" + i + "-" + format, format, ...render(template, fields) });
    };
    add("brackets", "🧭🪵" + i + "\t<{name}>|{org}… {address}!\r\n");
    add("record", "[off] {org}\u00a0→ \x1b[34m{name}\x1b[0m\r\n{email}\n");
    add("json", JSON.stringify({ task: i, owner: "{name}", team: "{org}", info: "{address}" }));
    add("compact", "id=" + i + "|{name}|{org}|{address}\u200b");
    add("unicode", "«{name}»\u0308 ✈️ {org} 北 / {address}\t{email}");
    add("retry", "retry {upper} ⇢ {spaced} @ {org}");
    for (const cut of [222, 412, 602]) {
      const prefix = " log".repeat(cut - 1 - (i % 5));
      const suffix = " ok".repeat(41 + (i % 11));
      add("name-" + cut, prefix + " {name} | {org}" + suffix);
      add("byte-" + cut, prefix + " 🧭{address} ({name})" + suffix);
    }
    return examples;
  }).flat();

export const corpus = (suite: string): Case[] => {
  if (suite === "boundary") return boundary();
  if (suite === "pilot") return examples("pilot");
  if (suite === "stress") return stress();
  if (suite === "development") return development();
  if (suite === "sample") return development().filter((_, i) => i % 4 === Math.floor(i / 4) % 4);
  throw Error("Unknown synthetic suite");
};
