import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { digest } from "../../climb/score.ts";
import { verifyEdits } from "../../edition2/application.ts";
import { resolveBudget } from "../budget-replay.ts";
import { fidelity, projection, loadRecords } from "../transfer/projection.ts";
import { table, json } from "./tables.ts";

const [dir, work, out] = process.argv.slice(2);
assert(dir && work && out);
const plain = loadRecords(dir, "plain");
const previous = table("projection").filter((r) => r.track === "original");
const traces = [],
  records = [];
const controls = (text: string) =>
  [...text.matchAll(new RegExp("\x1b" + String.raw`\[(?:K|(?:0|1;35|35;1|32|39)?m)`, "gu"))].map(
    (m) => [m.index, m[0]],
  );
const seen = new Set<string>();
let cursor = 0;
for (const program of ["jq", "grep"] as const) {
  for (const [index, { row, data }] of loadRecords(dir, program).entries()) {
    const base = plain[index % plain.length]!;
    const { lift, drop } = projection(row.input, base.row.input);
    for (const arm of ["pp", "ee", "pe", "ep"]) {
      const { input } = arm.endsWith("e") ? row : base.row;
      const plainEntries = base.data.original,
        rawEntries = data.original;
      const proposals = {
        pp: plainEntries,
        ee: rawEntries,
        pe: plainEntries.map(lift),
        ep: rawEntries.flatMap(drop),
      }[arm]!;
      const { result } = await resolveBudget({ input }, "original", proposals);
      verifyEdits(input, result);
      const prior = previous[cursor++]!;
      assert.equal(prior.arm, arm);
      assert.equal(prior.id, row.id);
      assert.equal(digest(result), prior.hash);
      const { output, replacements } = result;
      const { id, side, order } = prior;
      const record = {
        program,
        index,
        id,
        side,
        order,
        arm,
        input,
        output,
        edits: replacements.map((e) => [e.sourceStart, e.sourceEnd, e.start, e.end]),
        mask: prior.mask,
        ...fidelity(input, output),
      };
      records.push(record);
      const fragment = output
        .replaceAll(new RegExp("\x1b" + String.raw`\[(?:K|[\d;]*m)`, "gu"), "")
        .match(new RegExp("\x1b" + String.raw`\[(S|975 K|274 K)`, "u"))?.[1];
      const first = fragment && !seen.has(fragment);
      if (fragment) seen.add(fragment);
      const focus = program === "jq" ? ["a19", "a22", "c17", "c21"] : ["b15", "b18", "b28", "a14"];
      if (first || (focus.includes(row.id) && arm.endsWith("e"))) {
        traces.push({
          ...record,
          controlsBefore: controls(input),
          controlsAfter: controls(output),
        });
      }
    }
  }
}
assert.equal(cursor, previous.length);
json(out, "consumer-examples", traces);
writeFileSync(work + "/consumer.json", JSON.stringify(records), { flag: "wx" });
