/// <reference types="node" />
import { readFileSync } from "node:fs";
import { resolveConfig } from "../../src/core/config.ts";
import { scrub } from "../../src/core/engine.ts";
import { predict, restore, type Prediction } from "../climb/evaluate.ts";
import { digest, report, score } from "../climb/score.ts";
import { seedLab } from "./seed-factor.ts";
import { replayRuntime } from "./semantic-replay.ts";

const messages: [string, string, string, ...string[]][] = JSON.parse(
  readFileSync(new URL("./observer-messages.json", import.meta.url), "utf8"),
);
const tokens = (line: string) => new Set(line.toLowerCase().match(/[a-z]+/gu) ?? []);
export const guess = (visible: string, choices: string[], known?: string) => {
  const seen = tokens(visible);
  if (known === undefined) {
    const missing = choices.filter((name) => !seen.has(name.toLowerCase()));
    return missing.length === 1 ? missing[0] : undefined;
  }
  const words = tokens(known);
  const fixed = choices.filter((name) => words.has(name.toLowerCase()));
  if (fixed.length !== 1) return;
  return seen.has(fixed[0]!.toLowerCase()) ? choices.find((name) => name !== fixed[0]) : fixed[0];
};

// Exploratory observer without a candidate list. Ignore variable arguments
// and guess only a single missing invariant token.
export const missingWord = (visible: string, template: string) => {
  const seen = tokens(visible);
  const missing = Array.from(tokens(template)).filter((t) => t.length >= 3 && !seen.has(t));
  if (missing.length !== 1) return;
  return missing[0]![0]!.toUpperCase() + missing[0]!.slice(1);
};
const trials = () => {
  const rows = [];
  const repeats = new Set<string>();
  for (const [i, [program, collision, template, ...args]] of messages.entries()) {
    const decoy = messages[(i + 4) % 8]![1],
      choices = [collision, decoy].sort();
    for (const given of ["Nina", "Oscar"])
      for (const first of [true, false])
        for (const surname of choices) {
          const full = given + " " + surname;
          const field = 'full_name="' + full + '"';
          for (const arg of [...(args.length ? args : [""]), null]) {
            const repeat = arg === null;
            const message = repeat
              ? "Please ask " + surname + " about this."
              : template.replace("@", arg);
            const input = first ? field + "\n" + message : message + "\n" + field;
            if (repeat && repeats.has(input)) continue;
            if (repeat) repeats.add(input);
            const start = input.indexOf(full);
            const gold = [{ start, end: start + full.length, type: "person" }];
            if (repeat) {
              const ref = input.indexOf("Please ask ") + "Please ask ".length;
              gold.push({ start: ref, end: ref + surname.length, type: "person" });
              gold.sort((a, b) => a.start - b.start);
            }
            const id = [program, given, first, surname, arg ?? "repeat"].join("/");
            rows.push({
              id,
              input,
              gold,
              format: program,
              template,
              message,
              first,
              choices,
              collision,
              surname,
              repeat,
              variable: args.length > 0,
            });
          }
        }
  }
  return rows.sort((a, b) => digest(a.id).localeCompare(digest(b.id)));
};
const totals = () => ({
  assignments: 0,
  fullyCovered: 0,
  correct: 0,
  correctCovered: 0,
  wrong: 0,
  abstained: 0,
  falseCollision: 0,
  collisionHits: 0,
  consistent: 0,
});
type Counts = ReturnType<typeof totals>;
const record = (
  count: Counts,
  answer: string | undefined,
  row: ReturnType<typeof trials>[number],
  covered: boolean,
) => {
  count.assignments++;
  if (covered) count.fullyCovered++;
  if (!answer) count.abstained++;
  else if (answer === row.surname) {
    count.correct++;
    if (covered) count.correctCovered++;
    if (answer === row.collision) count.collisionHits++;
  } else {
    count.wrong++;
    if (answer === row.collision) count.falseCollision++;
  }
};
const study = async (backend: string) => {
  const lab = process.argv[2] === "omit" ? await seedLab() : undefined;
  const rows = trials(),
    groups = new Map<string, Counts>();
  const runtime = backend === "rules" ? undefined : await replayRuntime(backend);
  const predictions: Prediction[][] = [],
    outputs: string[] = [];
  try {
    for (const row of rows) {
      const entries = runtime ? await predict(row.input, runtime.infer) : [];
      if (!entries) throw Error("Missing inference");
      predictions.push(entries);
      for (const [salt, config] of [
        ["default", resolveConfig()],
        ["second", resolveConfig({ salt: "observer-2" })],
      ] as const) {
        const fieldStart = row.input.indexOf("full_name=");
        lab?.omit({
          start: fieldStart,
          end:
            row.input.indexOf("\n", fieldStart) === -1
              ? row.input.length
              : row.input.indexOf("\n", fieldStart),
        });
        const result = await (lab?.scrub ?? scrub)(row.input, {
          config,
          semantic: async () => restore(row.input, entries),
        });
        outputs.push(digest(result));
        const audit = report();
        score(audit, row, result);
        const lines = result.output.split("\n");
        if (audit.counts.violations || lines.length !== 2) throw Error("Invalid output " + row.id);
        const line = lines[Number(row.first)]!;
        const counter = (group: string, observer: string) => {
          const key = [backend, salt, group, observer].join(",");
          if (!groups.has(key)) groups.set(key, totals());
          return groups.get(key)!;
        };
        if (row.repeat) {
          const count = counter("repeat", "link");
          const name = /^full_name="([^"]+)"$/.exec(lines[Number(!row.first)]!)?.[1];
          count.assignments++;
          if (!audit.counts.uncovered) {
            count.fullyCovered++;
            if (
              name &&
              line.toLowerCase() ===
                "please ask " + name.split(" ").at(-1)!.toLowerCase() + " about this."
            )
              count.consistent++;
          }
          continue;
        }
        const answers = {
          template: guess(line, row.choices, row.template),
          full: guess(line, row.choices, row.message),
          unknown: guess(line, row.choices),
          restored: guess(row.message, row.choices, row.template),
          fixed: row.collision,
          open: missingWord(line, row.template),
        };
        for (const [observer, answer] of Object.entries(answers)) {
          for (const group of [row.format, row.variable ? "variable" : "static"]) {
            record(counter(group, observer), answer, row, audit.counts.uncovered === 0);
          }
        }
      }
    }
  } finally {
    await runtime?.release?.();
  }
  console.error(backend, rows.length, digest(rows), digest(predictions), digest(outputs));
  for (const [key, counts] of groups) console.log([key, ...Object.values(counts)].join(","));
};
if (import.meta.main) {
  console.log(["backend", "salt", "group", "observer", ...Object.keys(totals())].join(","));
  for (const backend of ["rules", "wasm", "demo-wasm"]) await study(backend);
}
