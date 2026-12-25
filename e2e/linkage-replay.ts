import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { digest } from "../scripts/climb/score.ts";
import { verifyEdits } from "../scripts/edition2/application.ts";
import { outsiderBatch } from "../scripts/studies/linkage/outsiders.ts";
import { families, panel, requests, salts } from "../scripts/studies/linkage/panel.ts";
import { json } from "../scripts/studies/revision/tables.ts";
import type { Host } from "./edition2-host.ts";
import { scan } from "./edition2-scan.ts";

type Receipt = { family: string; salt: string; inputs: string; outputs: string; count: number };
type Pipeline = "desktop" | "demo";
const evidence = "docs/research/linkage/";
const salt = salts[0]!;
const expected = (pipeline: Pipeline) => {
  const root = pipeline === "desktop" ? evidence : evidence + "demo/";
  const worker = JSON.parse(readFileSync(root + "worker.json", "utf8")) as Receipt[];
  const decoys = JSON.parse(
    readFileSync(evidence + "demo/outsider-batches.json", "utf8"),
  ) as Record<Pipeline, Omit<Receipt, "family">>[];
  const rows = [...worker, ...decoys.map((r) => ({ ...r[pipeline], family: "outsiders" }))];
  return rows.filter((r) => r.salt === salt);
};

// Check complete results in the original order after serving requests in reverse order.
export const replayWorkers = async (host: Host, pipeline: Pipeline, out: string) => {
  const receipts = expected(pipeline);
  assert.deepEqual(
    receipts.map((r) => r.family),
    [...families, "outsiders"],
  );
  const checks = [];
  for (const receipt of receipts) {
    const { family } = receipt;
    const batch = family === "outsiders" ? outsiderBatch(salt) : requests(panel(family), salt);
    assert.equal(batch.length, receipt.count);
    assert(batch.every((r) => r.forget));
    assert.equal(digest(batch), receipt.inputs);
    const reversed = batch.toReversed();
    const { results, environment } = await scan(host, reversed);
    results.reverse();
    assert.equal(results.length, batch.length);
    for (const [i, result] of results.entries()) verifyEdits(batch[i]!.input, result);
    const outputs = digest(results);
    assert.equal(
      outputs,
      receipt.outputs,
      pipeline + "/" + family + " differs from the original capture",
    );
    checks.push({
      family,
      salt,
      count: batch.length,
      inputs: digest(batch),
      reversed: digest(reversed),
      outputs,
      environment,
    });
    console.log(pipeline, family, results.length, "matched");
  }
  json(out, "replay-" + pipeline, checks);
};
