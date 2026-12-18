import { readFileSync } from "node:fs";
import { resolveConfig } from "../../src/core/config.ts";
import { scrub } from "../../src/core/engine.ts";
import { predict, restore } from "../climb/evaluate.ts";
import { digest, report, score } from "../climb/score.ts";
import { loadShipping } from "./shipping.ts";
import { eventCounts, transferCases } from "./transfer.ts";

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
  invalid: [] as string[],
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
  const stable = hash === digest(await run());
  const violations = summary.counts.violations;
  score(summary, row, result, stable);
  const group = layouts.get(format) ?? report();
  score(group, row, result, stable);
  layouts.set(format, group);
  if (summary.counts.violations !== violations) {
    events.invalid.push(digest(id));
    continue;
  }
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
  if (prior.corpus !== corpus || prior.backend !== backend || !prior.events)
    throw new Error("Incompatible reference run");
  const reference = (key: EventType): string[] => {
    const values: unknown = prior.events[key];
    if (!Array.isArray(values) || !values.every((value) => typeof value === "string"))
      throw new Error("Invalid reference events");
    return values;
  };
  const failed = reference("invalid");
  const exclude = new Set([...failed, ...events.invalid]);
  const paired = cases.filter(({ id }) => !exclude.has(digest(id)));
  // A whole miss is keyed by occurrence. Exclude both occurrences
  // when either engine produced an invalid document.
  for (const { id, gold } of cases) {
    if (exclude.has(digest(id))) gold.forEach((_, i) => exclude.add(digest([id, i])));
  }
  const transitions = (key: EventType) => eventCounts(reference(key), events[key], exclude);
  return {
    invalid: eventCounts(failed, events.invalid, new Set()),
    documents: paired.length,
    occurrences: paired.reduce((sum, row) => sum + row.gold.length, 0),
    cleanDocuments: paired.filter((row) => row.gold.length === 0).length,
    mixedDocuments: paired.filter((row) => row.gold.length === 1).length,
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
