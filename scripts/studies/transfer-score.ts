import { readFileSync } from "node:fs";
import { resolveConfig } from "../../src/core/config.ts";
import { scrub } from "../../src/core/engine.ts";
import { predict, restore } from "../climb/evaluate.ts";
import { digest, report, score } from "../climb/score.ts";
import { loadShipping } from "./shipping.ts";
import { transferCases } from "./transfer.ts";

const cases = transferCases();
const corpus = digest(cases);
const backend = process.argv[2] ?? "";
const priorPath = process.argv[3];
const infer = await loadShipping(backend);
const config = resolveConfig();
const outputs: string[] = [];
const predictions: string[] = [];
const summary = report();
const layouts = new Map<string, ReturnType<typeof report>>();
const events = {
  whole: [] as string[],
  unsafe: [] as string[],
  clean: [] as string[],
  mixedControl: [] as string[],
};
type EventType = keyof typeof events;

for (const row of cases) {
  const { input, id, format } = row;
  const entries = await predict(input, infer);
  if (!entries) throw new Error("Missing inference");
  predictions.push(digest(entries));
  const run = () => scrub(input, { config, semantic: async () => restore(input, entries) });
  const result = await run();
  const hash = digest(result);
  outputs.push(hash);
  const previous = summary.counts.unsafeDocuments;
  const first = summary.issues.length;
  score(summary, row, result, hash === digest(await run()));
  if (summary.counts.violations) throw new Error("Invalid output on " + id);
  const group = layouts.get(format) ?? report();
  score(group, row, result);
  layouts.set(format, group);
  for (const { kind, index } of summary.issues.slice(first))
    if (kind === "whole") events.whole.push(digest([id, index]));
  if (previous !== summary.counts.unsafeDocuments) events.unsafe.push(digest(id));
  if (!row.gold.length && result.replacements.length) events.clean.push(digest(id));
  if (row.gold.length === 1) {
    const { start, end } = row.controls[0]!;
    if (result.replacements.some((span) => span.sourceStart < end && start < span.sourceEnd))
      events.mixedControl.push(digest(id));
  }
}

const compare = (file: string) => {
  const prior = JSON.parse(readFileSync(file, "utf8"));
  if (prior.corpus !== corpus || prior.backend !== backend || prior.counts.violations)
    throw new Error("Incompatible reference run");
  const transitions = (key: EventType) => {
    const values: unknown = prior.events[key];
    if (!Array.isArray(values) || !values.every((value) => typeof value === "string"))
      throw new Error("Invalid reference events");
    const before = new Set(values);
    const after = new Set(events[key]);
    const added = events[key].filter((value) => !before.has(value)).length;
    const removed = values.filter((value) => !after.has(value)).length;
    return { before: before.size, after: after.size, added, removed };
  };
  return {
    whole: transitions("whole"),
    unsafe: transitions("unsafe"),
    clean: transitions("clean"),
    mixedControl: transitions("mixedControl"),
  };
};

console.log(
  JSON.stringify({
    backend,
    corpus,
    predictions: digest(predictions),
    outputs: digest(outputs),
    counts: summary.counts,
    layouts: Object.fromEntries([...layouts].map(([key, { counts }]) => [key, counts])),
    mixedControl: events.mixedControl.length,
    transitions: priorPath ? compare(priorPath) : undefined,
    events: priorPath ? undefined : events,
  }),
);
