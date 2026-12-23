import assert from "node:assert/strict";
import { install, trace } from "../transfer/boundary-hook.ts";
import { json } from "./tables.ts";

const [out] = process.argv.slice(2);
assert(out);
const check = install();
const { scrub } = await import("../../../src/core/engine.ts");
const { resolveConfig } = await import("../../../src/core/config.ts");
const { default: config } = await import("../../../leshy.config.ts");
const { verifyEdits } = await import("../../edition2/application.ts");
check();

const trials = [];
for (const salt of ["leshy-v1", "independent-transfer-second-seed"]) {
  const run = async (
    input: string,
    keep: string[] = [],
    late: { start: number; end: number }[] = [],
  ) => {
    const { result } = await trace(
      input,
      () => scrub(input, { config: resolveConfig(config, { salt, keep }) }),
      [],
      late,
    );
    verifyEdits(input, result);
    return result;
  };
  const original = "first_name=River";
  const alone = await run(original);
  const target = alone.replacements[0]!.fake;
  for (const label of [target, "Meadow"]) {
    const input = original + "\nfirst_name=" + label;
    const before = await run(input);
    assert.equal(before.replacements.length, 2);
    const selected = before.replacements[1]!;
    assert.equal(input.slice(selected.sourceStart, selected.sourceEnd), label);
    const overlay = before.output.slice(0, selected.start) + label;
    const kept = await run(input, [label]);
    const late = await run(input, [], [{ start: selected.sourceStart, end: selected.sourceEnd }]);
    trials.push({
      salt,
      input,
      target,
      forced: label === target,
      before: before.output,
      kept: kept.output,
      late: late.output,
      overlay,
    });
  }
}
json(out, "collision", trials);
