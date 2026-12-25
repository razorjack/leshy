import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { ScrubResult } from "../../../src/core/types.ts";
import { digest } from "../../climb/score.ts";
import { verifyEdits } from "../../edition2/application.ts";
import { transferBatch } from "./transfer.ts";

export const transferCapture = (dir: string, salt: string) => {
  const batch = transferBatch(salt);
  const { results, ...receipt } = JSON.parse(
    readFileSync(dir + "/transfer-" + salt + ".json", "utf8"),
  ) as {
    inputs: string;
    outputs: string;
    version: string;
    results: ScrubResult[];
  };
  assert.equal(receipt.version, "0.9.2");
  assert.equal(receipt.inputs, digest(batch));
  assert.equal(receipt.outputs, digest(results));
  assert.equal(batch.length, results.length);
  const index = new Map(
    batch.map(({ input }, i) => {
      verifyEdits(input, results[i]!);
      return [input, results[i]!] as const;
    }),
  );
  assert.equal(index.size, batch.length);
  return { receipt, index };
};
