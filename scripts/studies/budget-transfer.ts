/// <reference types="node" />
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Prediction } from "../climb/evaluate.ts";
import { digest } from "../climb/score.ts";
import { predictions } from "./coordinate-capture.ts";
import { desktopCases } from "./desktop-choice.ts";
import { compare, run, save, type Track } from "./budget-replay.ts";
import { transitions } from "./paired-stages.ts";

const [dir, suite, gliner, nym] = process.argv.slice(2);
assert(dir && gliner && nym && (suite === "independent" || suite === "sealed"));
const rows = desktopCases(suite);
const n = predictions(nym, suite, "nym");
const captures = readFileSync(gliner, "utf8")
  .trim()
  .split("\n")
  .map(
    (line) =>
      JSON.parse(line) as {
        i: number;
        input: string;
        original: Prediction[];
        aligned: Prediction[];
        windows: unknown[];
      },
  );
assert.equal(captures.length, rows.length);
assert.equal(
  digest(captures.map((c) => c.windows)),
  suite === "independent"
    ? "b71183986c32d6d791c0562a1cd89dfd95f33f7bc02e29d801bd667bb0c67249"
    : "0f893dfacf0c174ec090ad15b48d325b9dbf45ee73c5a8f54a1435b5b0fe6a8e",
);
const fitted = readFileSync(dir + "/sensitivity.csv", "utf8")
  .trim()
  .split("\n")
  .map((line) => line.split(","));
const settings = (track: Track, policy: string) => {
  if (policy === "default") return { person: 0, org: 0, address: 0 };
  const match = fitted.filter((r) => r[0] === track && r[1] === policy && r[2] === "full");
  assert.equal(match.length, 1);
  const [, , , person, org, address] = match[0]!;
  return { person: Number(person), org: Number(org), address: Number(address) };
};
type Trial = Awaited<ReturnType<typeof run>>;
const apply = async (i: number, track: Track) => {
  const row = rows[i]!;
  const capture = captures[i]!;
  assert(capture.i === i && capture.input === digest(row.input));
  const entries = track === "nym" ? n.trace[i]! : capture[track];
  const result: Trial[] = [];
  for (const policy of ["default", "shared", "labels"]) {
    const floor = settings(track, policy);
    const select = entries.filter((s) => {
      assert(s.detector === "person" || s.detector === "org" || s.detector === "address");
      return s.score >= floor[s.detector];
    });
    const first = result[0];
    result.push(first && select.length === entries.length ? first : await run(row, track, select));
  }
  return result;
};
const sum = <T extends Record<string, number>>(values: T[]) => {
  const result = { ...values[0]! };
  for (const v of values.slice(1)) {
    for (const k of Object.keys(result) as (keyof T)[])
      result[k] = (result[k]! + v[k]!) as T[keyof T];
  }
  return result;
};

const outcomes = [];
for (const [i, row] of rows.entries()) {
  const original = await apply(i, "original");
  const aligned = await apply(i, "aligned");
  const challenger = await apply(i, "nym");
  outcomes.push({ format: row.format, original, aligned, nym: challenger });
}

const summary = [];
for (const format of ["all", "plain", "block", "target"]) {
  const cases = outcomes.filter((r) => format === "all" || r.format === format);
  for (const [i, policy] of ["default", "shared", "labels"].entries()) {
    for (const track of ["original", "aligned", "nym"] as const) {
      const scores = cases.map((r) => compare(r[track][0]!, r[track][i]!));
      const pairs = cases.map((r) => transitions(r[track][i]!.marks, r.nym[i]!.marks));
      summary.push({ format, track, policy, ...sum(scores), ...sum(pairs) });
    }
  }
}
save(dir, suite, summary);
