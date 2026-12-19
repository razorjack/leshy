import { resolveConfig } from "../../src/core/config.ts";
import { scrub } from "../../src/core/engine.ts";
import { predict, restore, type Prediction } from "../climb/evaluate.ts";
import { digest, report, score } from "../climb/score.ts";
import { touchedControl } from "./coverage-delta.ts";
import { programCases, type ProgramCase } from "./program-output.ts";
import { replayRuntime } from "./semantic-replay.ts";

const totals = () => ({
  documents: 0,
  unsafe: 0,
  touched: 0,
  exactDocuments: 0,
  consistent: 0,
  changedOnly: 0,
  wrongChange: 0,
  linked: 0,
  correct: 0,
  incorrect: 0,
});

// The observer knows the unmodified program message and receives only the
// export. Do not use the redactor's spans or the original name to infer a word.
const renderedName = (output: string) => {
  const field = /^full_name="([^"\r\n]+)"$/m.exec(output);
  if (!field) return;
  const name = field[1]!.split(/\s+/);
  if (name.length < 2) return;
  return { surname: name.at(-1)!.toLowerCase(), body: output.replace(field[0], "").trim() };
};

export const inferWords = (message: string, output: string) => {
  const linked = new Set<string>();
  const changed = new Set<string>();
  const name = renderedName(output);
  if (!name) return { linked, changed };
  const words = (text: string) => text.toLowerCase().match(/[\p{L}\p{M}]+/gu) ?? [];
  const original = words(message);
  const seen = words(name.body);
  if (original.length !== seen.length) return { linked, changed };
  for (const [index, word] of seen.entries()) {
    if (word === original[index]) continue;
    changed.add(original[index]!);
    if (word === name.surname) linked.add(original[index]!);
  }
  return { linked, changed };
};

const recordLinks = (group: ReturnType<typeof totals>, row: ProgramCase, output: string) => {
  if (row.role === "repeat") {
    const name = renderedName(output);
    if (name && name.body.toLowerCase() === "please ask " + name.surname + " about this.")
      group.consistent++;
    return;
  }
  const message = row.controls[0]!;
  const { linked, changed } = inferWords(row.input.slice(message.start, message.end), output);
  const real = row.role === "collision" ? row.surname.toLowerCase() : "moreno";
  if (changed.size === 1) {
    if (changed.has(real)) group.changedOnly++;
    else group.wrongChange++;
  }
  if (linked.size) group.linked++;
  const correct = linked.has(real);
  if (correct) group.correct++;
  group.incorrect += linked.size - Number(correct);
};

export const programStudy = async (
  rows: ProgramCase[],
  infer: (input: string, index: number) => Promise<Prediction[] | null>,
) => {
  const groups: Record<string, ReturnType<typeof totals>> = {};
  const predictions: string[] = [],
    outputs: string[] = [];
  const salts = { default: resolveConfig(), second: resolveConfig({ salt: "program-control-2" }) };
  for (const [index, row] of rows.entries()) {
    const entries = await infer(row.input, index);
    if (!entries) throw new Error("Missing inference");
    predictions.push(digest(entries));
    for (const [salt, config] of Object.entries(salts)) {
      const out = await scrub(row.input, {
        config,
        semantic: async () => restore(row.input, entries),
      });
      const audit = report();
      score(audit, row, out);
      if (audit.counts.violations) throw new Error("Invalid output");
      outputs.push(digest(out));
      const key = [salt, row.format.startsWith("git") ? "git" : "node", row.role].join("/");
      const group = (groups[key] ??= totals());
      group.documents++;
      if (audit.counts.unsafeDocuments) group.unsafe++;
      if (touchedControl(row, out.replacements)) group.touched++;
      recordLinks(group, row, out.output);
      if (!audit.counts.inexact) group.exactDocuments++;
    }
  }
  return {
    corpus: digest(rows),
    predictions: digest(predictions),
    outputs: digest(outputs),
    groups,
  };
};

if (import.meta.main) {
  const [backend] = process.argv.slice(2);
  if (!backend) throw new Error("Expected a backend");
  const runtime = backend === "rules" ? undefined : await replayRuntime(backend);
  try {
    const study = await programStudy(programCases(), async (input) =>
      runtime ? predict(input, runtime.infer) : [],
    );
    console.log(JSON.stringify({ backend, ...study }, null, 2));
  } finally {
    await runtime?.release?.();
  }
}
