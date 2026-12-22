import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import type { ScrubResult } from "../../../src/core/types.ts";
import { unstyled } from "../../../src/core/detect/terminal.ts";
import { digest } from "../../climb/score.ts";
import { open, readPanel, render } from "../../edition2/panel/input.ts";
import { verifyEdits } from "../../edition2/application.ts";
import { panel, expand } from "./incidents.ts";
import { programs, emissions } from "./programs.ts";
import { raw } from "./raw.ts";

const [dir, out, reportDir = out] = process.argv.slice(2);
assert(dir && out);
const read = (file: string) => readFileSync(out + "/" + file, "utf8");
const table = (name: string) => {
  const [header, ...lines] = read(name + ".csv")
    .trimEnd()
    .split("\n");
  const keys = header!.split(",");
  return lines.map((line) => {
    const values = line.split(",");
    assert.equal(keys.length, values.length);
    return Object.fromEntries(keys.map((k, i) => [k, values[i]!]));
  });
};
const report: object[] = [];
const load = (name: string, rows: { input: string }[]) => {
  const batch = JSON.parse(readFileSync(dir + "/worker-" + name + ".json", "utf8")) as {
    inputs: string;
    outputs: string;
    results: ScrubResult[];
    version: string;
    environment: unknown;
    name: string;
  };
  assert.equal(batch.name, name);
  assert.equal(batch.inputs, digest(rows.map((r) => r.input)));
  assert.equal(batch.outputs, digest(batch.results));
  assert.equal(batch.results.length, rows.length);
  for (const [i, result] of batch.results.entries()) verifyEdits(rows[i]!.input, result);
  const { results, ...identity } = batch;
  report.push({ ...identity, count: rows.length });
  return results;
};
const invoice = render(readPanel().incidents.find((i) => i.id === "b21")!, "positive", "target");
const traces = table("invoice").filter((r) => r.track === "original");
const invoiceRows = traces.map((row) => {
  let i = 0;
  const input = invoice.input.replaceAll(open, () =>
    row.order![i++] === "A" ? open : "\x1b[35;1m",
  );
  return { input };
});
for (const [i, result] of load("invoice", invoiceRows).entries()) {
  assert.equal(digest(unstyled(result.output)), traces[i]!.output);
}
const sums = table("programs");
for (const program of programs) {
  const values = load(program, emissions(program).flat()).map(digest);
  const group = sums.find((r) => r.program === program && r.track === "original")!;
  assert.equal(digest(values.slice(0, 192)), group.digestA);
  if (program !== "plain") assert.equal(digest(values.slice(192)), group.digestB);
}
const gliner = load("gliner", panel().flatMap(expand));
const ref = JSON.parse(read("reference.json")) as { model: string; outputs: string }[];
assert.equal(digest(gliner.map(digest)), ref.find((r) => r.model === "gliner")!.outputs);
const rawResults = load("raw", raw().flat());
const expected = table("raw")
  .filter((r) => r.track === "original")
  .flatMap((r) => [r.outputA, r.outputB]);
assert.deepEqual(rawResults.map(digest), expected);
writeFileSync(reportDir + "/worker.json", JSON.stringify(report, null, 2) + "\n", { flag: "wx" });
