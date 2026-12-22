import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { stripVTControlCharacters as strip } from "node:util";
import { install, intervene } from "../repeat-intervention.ts";
const [dir, out] = process.argv.slice(2);
assert(dir && out);
const check = install();
const { loadRecords, projection, fidelity } = await import("./projection.ts");
const { resolveBudget } = await import("../budget-replay.ts");
const { verifyEdits } = await import("../../edition2/application.ts");
const { digest } = await import("../../climb/score.ts");
check();

const plain = loadRecords(dir, "plain");
const output = [];
for (const program of ["jq", "grep"] as const) {
  const records = loadRecords(dir, program);
  for (const [index, { row }] of records.entries()) {
    if (row.id !== "c17") continue;
    const { input, clean } = row;
    const original = plain[index % plain.length]!;
    const { lift } = projection(input, original.row.input);
    const entries = original.data.original.map(lift);
    const run = async () => {
      const { result } = await resolveBudget(row, "original", entries);
      verifyEdits(input, result);
      assert.equal(fidelity(input, result.output).damaged, 0);
      return result;
    };
    const value = "Retry Queue";
    const start = input.indexOf(value);
    assert(start >= 0 && input.lastIndexOf(value) === start);
    const control = { start, end: start + value.length };
    const settings = {
      input,
      control,
      removed: control,
      withhold: true,
      restore: false,
      excluded: 0,
      crossing: false,
    };
    const before = await run();
    const after = await intervene(settings, run);
    assert(!settings.crossing);
    assert.equal(settings.excluded, 1);
    assert.deepEqual(await run(), before);
    const initial = strip(before.output),
      final = strip(after.output);
    output.push({
      program,
      order: index < plain.length ? "A" : "B",
      side: clean ? "clean" : "positive",
      baseline: digest(before),
      withheld: digest(after),
      initial: JSON.parse(initial),
      final: JSON.parse(final),
    });
  }
}
writeFileSync(out + "/record-example.json", JSON.stringify(output, null, 2) + "\n", { flag: "wx" });
