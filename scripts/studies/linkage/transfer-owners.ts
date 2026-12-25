import assert from "node:assert/strict";
import { install, intervene } from "./owners-hook.ts";

const [dir, out] = process.argv.slice(2);
assert(dir && out);
const check = install();
const { scrub } = await import("../../../src/core/engine.ts");
check();
const { resolveConfig } = await import("../../../src/core/config.ts");
const { transferCapture } = await import("./transfer-capture.ts");
const { transferPanel } = await import("./transfer.ts");
const { salts } = await import("./panel.ts");
const { verifyEdits } = await import("../../edition2/application.ts");
const { json } = await import("../revision/tables.ts");

// Selected by the archive review after comparing forward and reversed directories.
const salt = salts[2]!;
const group = 21;
const { cards } = transferPanel().find((r) => r.style === "last" && r.group === group)!;
const { index, receipt } = transferCapture(dir, salt);
const config = resolveConfig({}, { salt: salt + "/transfer" });
const render = async (ids: number[], settings: { occupy?: string; skip?: string } = {}) => {
  const input = ids.map((i) => cards[i]!.input).join("\n");
  const result = await intervene(settings, () => scrub(input, { config }));
  verifyEdits(input, result);
  const expected = ids.map((i) => cards[i]!.marks[0]!.text);
  assert.deepEqual(
    result.replacements.map((e) => input.slice(e.sourceStart, e.sourceEnd)),
    expected,
  );
  assert(result.replacements.every((r) => r.type === "person"));
  if (!settings.occupy && !settings.skip && (ids.length === 1 || ids.length === cards.length))
    assert.equal(result.output, index.get(input)!.output);
  return result.replacements.map((r) => r.fake);
};
const ids = [28, 23, 14];
const names = ids.map((id) => cards[id]!.marks[0]!.text);
const isolated = [];
for (const id of ids) isolated.push((await render([id]))[0]!);
const [one, two, three] = isolated;
assert(one && three && one === two && one !== three);
const all = cards.map((_, i) => i);
const forward = await render(all);
const reverse = (await render([...all].reverse())).reverse();
const control = (await render([0]))[0]!;
assert(!isolated.includes(control));
json(out, "transfer-owners", {
  salt: salt + "/transfer",
  group,
  ids,
  names,
  isolated,
  capture: receipt.outputs,
  forward: ids.map((id) => forward[id]),
  reverse: ids.map((id) => reverse[id]),
  together: await render(ids),
  withoutFirst: await render([23, 14]),
  withoutSecond: await render([28, 14]),
  skipFirst: await render(ids, { skip: one }),
  skipSecond: await render(ids, { skip: three }),
  addFirst: await render([23, 14], { occupy: one }),
  addSecond: await render([14], { occupy: three }),
  placebo: await render([23, 14], { occupy: control }),
});
