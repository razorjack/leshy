import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { ScrubResult } from "../../../src/core/types.ts";
import { resolveConfig } from "../../../src/core/config.ts";
import { scrub } from "../../../src/core/engine.ts";
import { digest } from "../../climb/score.ts";
import { verifyEdits } from "../../edition2/application.ts";
import { json } from "../revision/tables.ts";
import { salts } from "./panel.ts";
import { transferBatch, transferPanel } from "./transfer.ts";

const [dir, out] = process.argv.slice(2);
assert(dir && out);
const changes = [];
for (const [i, salt] of salts.entries()) {
  const batch = transferBatch(salt);
  const { results, inputs, outputs } = JSON.parse(
    readFileSync(dir + "/transfer-" + salt + ".json", "utf8"),
  ) as {
    inputs: string;
    outputs: string;
    results: ScrubResult[];
  };
  assert.equal(inputs, digest(batch));
  assert.equal(outputs, digest(results));
  const index = new Map(batch.map(({ input }, j) => [input, results[j]!]));
  const config = resolveConfig({}, { salt: salt + "/transfer" });
  for (const { group, style, cards, directories } of transferPanel()) {
    const solos = cards.map((t) => index.get(t.input)!.replacements[0]!.fake);
    const [forward, reverse] = directories.map((t) =>
      index.get(t.input)!.replacements.map((r) => r.fake),
    );
    assert(forward && reverse);
    for (const [actor, value] of solos.entries()) {
      if (value === forward[actor]) continue;
      const others = solos.flatMap((f, j) => (j !== actor && f === value ? [j] : []));
      const blocked = cards.findIndex((t) => t.marks[0]!.text === value);
      const common = {
        salt: i,
        style,
        group,
        actor,
        value,
        others,
        blocked,
        forward: forward[actor],
        reverse: reverse[31 - actor],
      };
      if (others.length || blocked < 0) {
        changes.push(common);
        continue;
      }
      const source = cards[actor]!.input;
      const second = cards[blocked]!.input;
      const pair = source + "\n" + second;
      const render = async (input: string, keep: string[] = []) => {
        const result = await scrub(input, { config: { ...config, keep } });
        verifyEdits(input, result);
        const first = result.replacements.find(
          (e) => input.slice(e.sourceStart, e.sourceEnd) === cards[actor]!.marks[0]!.text,
        );
        assert(first?.type === "person");
        return first.fake;
      };
      const control = cards.findIndex((_, j) => j !== actor && j !== blocked && solos[j] !== value);
      assert(control >= 0);
      changes.push({
        ...common,
        source,
        second,
        control,
        alone: await render(source),
        pair: await render(pair),
        opposite: await render(second + "\n" + source),
        kept: await render(pair, [value]),
        neighbor: await render(source + "\n" + cards[control]!.input),
      });
    }
  }
}
json(out, "transfer-audit", changes);
