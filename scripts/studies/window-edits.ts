import { WordSplitter } from "../../src/core/detect/semantic/gliner/processor.ts";
import { condense } from "../../src/core/detect/semantic/repeatedLines.ts";
import { fieldsFor } from "../benchmark/corpus.ts";
import type { Case } from "../climb/data.ts";

const splitter = new WordSplitter();
const words = (value: string) => Array.from(splitter.split(value), ([token]) => token);
const padding = Array.from(
  { length: 68 },
  (_, index) =>
    "TRACE sync shard_" +
    String.fromCharCode(97 + (index % 26)) +
    String.fromCharCode(97 + Math.floor(index / 26)) +
    " status = ok elapsed = " +
    (11 + index) +
    " ms\n",
).join("");
const tokens = Array.from(splitter.split(padding));
const prompts = {
  en: ["processed by", "billed to", "route via"],
  de: ["erfasst von", "Rechnung an", "Ziel ist"],
  pl: ["obsługuje", "faktura dla", "wyślij na"],
} as const;

export const positions = [
  50, 150, 200, 207, 208, 209, 210, 220, 230, 240, 247, 248, 249, 250, 260, 300,
];
export const makeEdits = (base: Case) => {
  const change = (prefix: string) => ({
    ...base,
    input: prefix + base.input.slice(4),
    gold: base.gold.map(({ start, end, type }) => ({
      type,
      start: start + prefix.length - 4,
      end: end + prefix.length - 4,
    })),
  });
  return { base, recase: change("iNFO"), insert: change("+INFO") };
};

interface Target {
  value: string;
  phrase: string;
  format: string;
  type: string;
}

const at = (target: Target, position: number, id: string) => {
  const length = position - 1 - words(target.phrase).length;
  const start = tokens[320 - length]![1];
  const prefix = "INFO " + padding.slice(start, tokens[320]![1]) + target.phrase + " ";
  const suffix = "\n" + padding.slice(tokens[320]![1], tokens[320 + 360 - position]![1]);
  const input = prefix + target.value + suffix;
  if (words(prefix).length !== position || condense(input).text !== input)
    throw new Error("Bad window position");
  const gold = target.type
    ? [{ start: prefix.length, end: prefix.length + target.value.length, type: target.type }]
    : [];
  return makeEdits({ id, format: target.format, input, gold });
};

export function* windowEdits(rounds: number) {
  let seed = 970000;
  for (const locale of ["en", "de", "pl"] as const) {
    const [by, bill, route] = prompts[locale];
    for (let i = 0; i < rounds; i++) {
      const values = fieldsFor(locale, seed++);
      const targets = [
        { value: values.name, phrase: by, type: "person", format: "name" },
        { value: values.name.toLowerCase(), phrase: by, type: "person", format: "lower" },
        { value: values.org, phrase: bill, type: "org", format: "company" },
        { value: values.address, phrase: route, type: "address", format: "address" },
        {
          value: [
            "Remote Scheduler",
            "Sync Task",
            "Routing Service",
            "Upload Queue",
            "Import Worker",
            "Sync Handler",
            "Notification Bot",
            "Backup Job",
            "Mail Relay",
            "Deployment Hook",
            "Offline Process",
            "Pipeline Stage",
            "System Agent",
            "Relay Service",
            "Payment Worker",
            "Audit Task",
          ][i % 16]!,
          phrase: by,
          type: "",
          format: "control",
        },
      ];
      for (const target of targets) {
        for (const position of positions) {
          const id = [locale, i, target.format, position].join("/");
          yield { position, ...at(target, position, id) };
        }
      }
    }
  }
}
