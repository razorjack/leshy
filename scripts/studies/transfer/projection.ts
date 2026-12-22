import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Prediction } from "../../climb/evaluate.ts";
import { digest } from "../../climb/score.ts";
import { save, type Track } from "../budget-replay.ts";
import { measure } from "../style-order-score.ts";
import type { Observed } from "../style-order.ts";
import { emissions, type Program } from "./programs.ts";

// Only the bytes emitted in the two compact log fixtures. K acts on blank cells here.
const control = new RegExp("\x1b" + String.raw`\[(?:K|(?:0|1;35|35;1|32|39)?m)`, "g");
export const projection = (input: string, plain: string) => {
  const raw: number[] = [];
  const visible = new Uint32Array(input.length + 1);
  let i = 0;
  const copy = (end: number) => {
    while (i < end) {
      assert.equal(input[i], plain[raw.length]);
      visible[i] = raw.length;
      raw.push(i++);
    }
  };
  for (const match of input.matchAll(control)) {
    copy(match.index);
    const end = match.index + match[0].length;
    visible.fill(raw.length, i, end);
    i = end;
  }
  copy(input.length);
  assert.equal(raw.length, plain.length);
  visible[input.length] = plain.length;
  const drop = (p: Prediction) => {
    const start = visible[p.start]!,
      end = visible[p.end]!;
    if (start === end) return [];
    return [{ ...p, start, end }];
  };
  const lift = (p: Prediction) => {
    const start = raw[p.start]!,
      end = 1 + raw[p.end - 1]!;
    const projected = { ...p, start, end };
    assert.deepEqual(drop(projected), [p]);
    assert.equal(input.slice(start, end).replaceAll(control, ""), plain.slice(p.start, p.end));
    return projected;
  };
  return { drop, lift };
};
export const fidelity = (input: string, output: string) => {
  const text = output.replaceAll(control, "");
  const damaged = +(
    text.includes("\x1b") || digest(input.match(control)) !== digest(output.match(control))
  );
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { damaged, invalid: 1, altered: 1 };
  }
  const valid =
    !!parsed &&
    typeof parsed === "object" &&
    Object.keys(parsed).join(",") === "level,message,retry" &&
    "level" in parsed &&
    parsed.level === "warn" &&
    "message" in parsed &&
    typeof parsed.message === "string" &&
    "retry" in parsed &&
    parsed.retry === false;
  return { damaged, invalid: 0, altered: +!valid };
};
export const loadRecords = (dir: string, name: Program) => {
  const rows = emissions(name).flat();
  const { corpus, hash, data } = JSON.parse(readFileSync(dir + "/" + name + ".json", "utf8")) as {
    corpus: string;
    hash: string;
    data: Observed[];
  };
  assert.equal(digest(rows), corpus);
  assert.equal(digest(data), hash);
  assert.equal(rows.length, data.length);
  return rows.map((row, i) => ({ row, data: data[i]! }));
};
const score = async (
  sample: ReturnType<typeof loadRecords>[number],
  track: Track,
  entries: Prediction[],
) => {
  const { row, data } = sample;
  const result = await measure(row, { ...data, [track]: entries }, track, "default");
  return {
    mask: result.masks.join("|"),
    alarm: +result.alarm,
    ...fidelity(row.input, result.raw.output),
    hash: result.result,
  };
};
if (import.meta.main) {
  const [dir, out] = process.argv.slice(2);
  assert(dir && out);
  const plain = loadRecords(dir, "plain");
  const rows = [];
  for (const program of ["jq", "grep"] as const) {
    const cases = loadRecords(dir, program);
    for (const [index, colored] of cases.entries()) {
      const original = plain[index % plain.length]!;
      const { row, data } = colored;
      assert.equal(original.row.id, row.id);
      assert.equal(original.row.clean, row.clean);
      const { lift, drop } = projection(row.input, original.row.input);
      for (const track of ["original", "aligned", "nym"] as const) {
        const visible = original.data[track],
          emitted = data[track],
          projected = emitted.flatMap(drop);
        const pp = await score(original, track, visible),
          ee = await score(colored, track, emitted);
        const pe = await score(colored, track, visible.map(lift)),
          ep = await score(original, track, projected);
        const identity = {
          program,
          track,
          order: index < plain.length ? "A" : "B",
          id: row.id,
          side: row.clean ? "clean" : "positive",
          proposals: emitted.length,
          dropped: emitted.length - projected.length,
        };
        for (const [arm, value] of Object.entries({ pp, ee, pe, ep }))
          rows.push({ ...identity, arm, ...value });
      }
    }
  }
  save(out, "projection", rows);
}
