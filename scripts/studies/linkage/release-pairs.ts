import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import type { ScrubResult } from "../../../src/core/types.ts";
import { digest } from "../../climb/score.ts";
import { verifyEdits } from "../../edition2/application.ts";
import { salts } from "./panel.ts";
import { transferBatch, transferPanel } from "./transfer.ts";

const [desktop, demo, out] = process.argv.slice(2);
assert(desktop && demo && out);
const lines = ["salt,style,group,actor,format,sameOutput,sameEdits"];
for (const [i, salt] of salts.entries()) {
  const batch = transferBatch(salt);
  const read = (root: string) => {
    const capture = JSON.parse(readFileSync(root + "/transfer-" + salt + ".json", "utf8")) as {
      inputs: string;
      outputs: string;
      results: ScrubResult[];
    };
    assert.equal(capture.inputs, digest(batch));
    assert.equal(capture.outputs, digest(capture.results));
    assert.equal(capture.results.length, batch.length);
    return new Map(
      batch.map(({ input }, j) => {
        const result = capture.results[j]!;
        verifyEdits(input, result);
        return [input, result] as const;
      }),
    );
  };
  const a = read(desktop),
    b = read(demo);
  for (const g of transferPanel()) {
    const check = (input: string, actor: number, format: string) => {
      const left = a.get(input)!,
        right = b.get(input)!;
      const edits = (r: ScrubResult) =>
        digest(r.replacements.map((e) => [e.sourceStart, e.sourceEnd, e.type, e.detector]));
      lines.push(
        [
          i,
          g.style,
          g.group,
          actor,
          format,
          Number(left.output === right.output),
          Number(edits(left) === edits(right)),
        ].join(","),
      );
    };
    g.cards.forEach((card, j) => check(card.input, j, "card"));
    g.directories.forEach((d, j) => check(d.input, j, "list"));
    g.queries.forEach((q, j) => q.forEach((r) => check(r.input, j, r.format)));
  }
}
writeFileSync(out + "/release-pairs.csv", lines.join("\n") + "\n", { flag: "wx" });
