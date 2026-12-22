/// <reference types="node" />
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { names, tokens, type Message } from "./help-sample.ts";
import { install, intervene } from "./repeat-intervention.ts";
import type { Prediction } from "../climb/evaluate.ts";
import { digest } from "../climb/score.ts";

const [backend, dir] = process.argv.slice(2);
assert(backend && ["rules", "gliner", "demo", "nym"].includes(backend) && dir);
const verify = install();
const { scrub } = await import("../../src/core/engine.ts");
const { resolveConfig } = await import("../../src/core/config.ts");
const { predict, restore } = await import("../climb/evaluate.ts");
const { loadWasm } = await import("./wasm-desktop.ts");
const { loadDemo } = await import("./shipping.ts");
const { loadNym } = await import("./budget-capture.ts");
const { desktopNym } = await import("./nym-config.ts");
const { verifyEdits } = await import("../edition2/application.ts");
const { save } = await import("./budget-replay.ts");
verify();

const source = JSON.parse(readFileSync("docs/research/help-observer/messages.json", "utf8")) as {
  dictionary: string;
  messages: Message[];
};
assert.equal(digest(names), source.dictionary);
const candidates = (line: string) => {
  const seen = tokens(line);
  return names.filter((n) => seen.has(n.toLowerCase()));
};
const chooseDecoy = ({ name, line, program }: Message) => {
  const options = names.filter((n) => n.length === name.length && n !== name);
  const hash = (candidate: string) => digest([program, line, candidate]);
  options.sort((a, b) => hash(a).localeCompare(hash(b)));
  return options[0]!;
};
const examples = () => {
  const rows = [];
  const seen = new Set<string>();
  for (const [index, message] of source.messages.entries()) {
    const { name, line, program } = message;
    const decoy = chooseDecoy(message);
    assert.deepEqual(candidates(line), [name]);
    for (const given of ["Nina", "Oscar"])
      for (const first of [true, false])
        for (const surname of [name, decoy]) {
          const full = given + " " + surname;
          const field = 'full_name="' + full + '"';
          for (const repeat of [false, true]) {
            const text = repeat ? "Please ask " + surname + " about this." : line;
            const input = first ? field + "\n" + text : text + "\n" + field;
            if (repeat && seen.has(input)) continue;
            seen.add(input);
            const start = (first ? 0 : text.length + 1) + 'full_name="'.length;
            const end = start + full.length;
            assert.equal(input.slice(start, end), full);
            const ref = (first ? field.length + 1 : 0) + "Please ask ".length;
            if (repeat) assert.equal(input.slice(ref, ref + surname.length), surname);
            rows.push({
              input,
              first,
              start,
              end,
              ref,
              repeat,
              index,
              program,
              name,
              surname,
              line,
              decoy,
            });
          }
        }
  }
  return rows;
};
type Example = ReturnType<typeof examples>[number];
const pipeline = (second: boolean) => {
  const base = second ? { salt: "observer-2" } : {};
  const nym = backend === "nym" ? desktopNym(base) : undefined;
  return { nym, config: nym?.config ?? resolveConfig(base) };
};
const pipelines = [pipeline(false), pipeline(true)];
const evaluate = async (row: Example, entries: Prediction[], second: boolean) => {
  const { input, start, end, ref, surname } = row;
  const { nym, config } = pipelines[Number(second)]!;
  const run = () =>
    scrub(input, {
      config,
      semantic: async () => {
        const spans = restore(input, entries);
        return nym ? nym.select(input, spans) : spans;
      },
    });
  const settings = {
    input,
    control: { start: 0, end: input.length },
    removed: { start, end },
    withhold: true,
    restore: false,
    excluded: 0,
    crossing: false,
  };
  const baseline = await run();
  const blocked = await intervene(settings, run);
  assert.deepEqual(await run(), baseline);
  return [baseline, blocked].map((result, index) => {
    verifyEdits(input, result);
    const bits = new Uint8Array(input.length);
    for (const edit of result.replacements) bits.fill(1, edit.sourceStart, edit.sourceEnd);
    const assigned = (a: number, b: number) =>
      result.replacements.find((e) => e.sourceStart === a && e.sourceEnd === b)?.fake;
    const privateFull = !bits.slice(start, end).includes(0);
    const lines = result.output.split("\n");
    assert.equal(lines.length, 2);
    const exported = lines[Number(row.first)]!;
    const common = {
      backend,
      salt: second ? "second" : "default",
      mode: index ? "blocked" : "standard",
    };
    const status = { privateFull: Number(privateFull), excluded: index ? settings.excluded : 0 };
    if (row.repeat) {
      const final = ref + surname.length;
      const full = assigned(start, end),
        token = assigned(ref, final);
      const bothFull = privateFull && !bits.slice(ref, final).includes(0);
      const exact = Boolean(full && token);
      const agree = exact && full!.split(/\s+/u).at(-1) === token;
      return {
        ...common,
        group: "repeat",
        ...status,
        bothFull: +bothFull,
        exact: +exact,
        agree: +agree,
        result: digest(result),
      };
    }
    const guess = candidates(row.line).filter((name) => !tokens(exported).has(name.toLowerCase()));
    const answer = guess.length === 1 ? guess[0] : undefined;
    const match = row.name === surname;
    assert(!answer || answer === row.name);
    return {
      ...common,
      group: "message",
      program: row.program,
      name: row.name,
      index: row.index,
      ...status,
      match: +match,
      changed: +(row.line !== exported),
      correct: +(answer === surname),
      wrong: +Boolean(answer && answer !== surname),
      abstain: +!answer,
      choiceCorrect: +((answer ?? row.decoy) === surname),
      result: digest(result),
    };
  });
};
const runtime = async () => {
  if (backend === "gliner") return loadWasm();
  if (backend === "demo") return loadDemo(true);
  if (backend === "nym") return loadNym();
};
const model = await runtime();
const rows = examples();
const records = [];
const hashes = [];
const proposals = new Map<Example, Prediction[]>();
try {
  for (const row of rows) {
    const entries = model ? await predict(row.input, model.infer) : [];
    assert(entries);
    proposals.set(row, entries);
    hashes.push(digest(entries));
    for (const second of [false, true]) records.push(...(await evaluate(row, entries, second)));
  }
} finally {
  await model?.release();
}
console.log(backend, rows.length, digest(rows), digest(hashes), digest(records));
const switches = new Map<string, number>();
for (const row of rows.filter((r) => !r.repeat && r.name === r.surname)) {
  const other = rows.find(
    (r) =>
      !r.repeat &&
      r.index === row.index &&
      r.first === row.first &&
      r.name !== r.surname &&
      r.input.slice(r.start, r.start + 4) === row.input.slice(row.start, row.start + 4),
  );
  assert(
    other &&
      row.input.length === other.input.length &&
      row.start === other.start &&
      row.end === other.end,
  );
  const states = [];
  for (const field of [row, other]) {
    for (const source of [row, other]) {
      const trial = await evaluate(field, proposals.get(source)!, false);
      for (const t of trial) assert(t.privateFull);
      states.push(trial.map((t) => ("abstain" in t ? Number(!t.abstain) : NaN)));
    }
  }
  for (const [j, mode] of ["standard", "blocked"].entries()) {
    const key = [backend, row.index, mode, ...states.map((s) => s[j])].join(",");
    switches.set(key, (switches.get(key) ?? 0) + 1);
  }
}
save(
  dir,
  backend + "-swap",
  [...switches].map(([key, n]) => {
    const [, index, mode, mm, md, dm, dd] = key.split(",");
    return { backend, index, mode, mm, md, dm, dd, n };
  }),
);
for (const group of ["message", "repeat"]) {
  const subset = records.filter((r) => r.group === group);
  const sums = new Map<string, Record<string, number>>();
  const fields =
    group === "message"
      ? [
          "privateFull",
          "excluded",
          "match",
          "changed",
          "correct",
          "wrong",
          "abstain",
          "choiceCorrect",
        ]
      : ["privateFull", "excluded", "bothFull", "exact", "agree"];
  for (const row of subset) {
    const key = [backend, row.salt, row.mode, "index" in row ? row.index : "all"].join(",");
    const totals = sums.get(key) ?? { n: 0 };
    totals.n!++;
    for (const name of fields) totals[name] = (totals[name] ?? 0) + Number(Reflect.get(row, name));
    sums.set(key, totals);
  }
  save(
    dir,
    backend + "-" + group,
    [...sums].map(([key, totals]) => {
      const [, salt, mode, index] = key.split(",");
      return { backend, salt, mode, index, ...totals };
    }),
  );
}
