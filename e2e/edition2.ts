import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { release } from "node:os";
import { digest } from "../scripts/climb/score.ts";
import { sources } from "../scripts/climb/identity.ts";
import { hardware } from "../scripts/worker/plan.ts";
import { finalScore, inputs, studyIdentity, verifyEdits } from "../scripts/edition2/application.ts";
import { editReport } from "../scripts/studies/worker-edits.ts";
import { demo, desktop, models, withHost, type Model, type Host } from "./edition2-host.ts";
import { scan, supersede } from "./edition2-scan.ts";

const model = process.argv[2] as Model;
assert(models.includes(model));
assert.equal(process.env.LESHY_LOAD, "shared");
const host = hardware();
assert(host.cpu?.includes("5950X") && host.os === "linux" && host.node === "v24.18.0");
const folder = ".benchmark/s2/checks";
mkdirSync(folder, { recursive: true });
const { panel, edits } = inputs();
const identity = studyIdentity();
const build = sources(model === "demo" ? [demo] : [desktop + "/dist", desktop + "/electron/out"]);

// One process per integration. Do not mix partial sessions or reuse a checkpoint under a new build.
const checkpoint = async (label: string, task: () => Promise<unknown>) => {
  const file = folder + "/" + model + "-" + label + ".json";
  const meta = { model, label, identity, build, host, kernel: release(), load: "shared" };
  if (!existsSync(file)) {
    const report = await task();
    writeFileSync(file, JSON.stringify({ meta, report, checksum: digest([meta, report]) }), {
      flag: "wx",
    });
  }
  const saved = JSON.parse(readFileSync(file, "utf8"));
  assert.deepEqual(saved.meta, meta);
  assert.equal(saved.checksum, digest([meta, saved.report]));
  console.log(model, label, saved.checksum);
};

const editStudy = async (app: Host) => {
  const requests = edits.map(({ input, format }) => ({ input, forget: format === "original" }));
  const cached = await scan(app, requests);
  const reset = await scan(
    app,
    requests.map(({ input }) => ({ input, forget: true })),
  );
  assert.equal(cached.results.length, edits.length);
  assert.equal(reset.results.length, edits.length);
  const differences: number[] = [];
  for (const [i, row] of edits.entries()) {
    const left = cached.results[i]!,
      right = reset.results[i]!;
    verifyEdits(row.input, left);
    verifyEdits(row.input, right);
    if (digest(left) !== digest(right)) differences.push(i);
  }
  const { groups, undoDifferences } = editReport(edits, cached.results);
  return {
    corpus: digest(edits),
    count: edits.length,
    cached: digest(cached.results),
    reset: digest(reset.results),
    differences,
    undoDifferences,
    changes: Object.fromEntries(Object.entries(groups).filter(([key]) => key.endsWith("/all"))),
  };
};

const behavior = async (app: Host) => {
  const last = "actor=alice@example.test\ncopy=alice@example.test";
  const long =
    Array.from(
      { length: 400 },
      (_, i) => "trace task " + i + " pending records=" + (400 - i) + " retry ok",
    ).join("\n") +
    "\n" +
    last;
  const { results } = await scan(app, [
    { input: last, forget: true },
    { input: last, forget: false, overrides: { keep: ["alice@example.test"] } },
    { input: last, forget: false, overrides: { semanticEnabled: false } },
    { input: last, forget: false, overrides: { salt: "other-session" } },
    { input: long, forget: true },
    { input: last, forget: true },
  ]);
  assert.equal(results.length, 6);
  for (const [i, result] of results.entries()) verifyEdits(i === 4 ? long : last, result);
  const expected = results[0]!;
  assert.equal(expected.replacements.length, 2);
  assert.equal(expected.replacements[0]!.fake, expected.replacements[1]!.fake);
  assert.equal(results[1]!.output, last);
  assert(!results[2]!.output.includes("alice@example.test"));
  assert.notEqual(expected.output, results[3]!.output);
  assert(!results[4]!.output.includes("alice@example.test"));
  assert.deepEqual(results[5], expected);
  const revision = await supersede(app, long, last);
  assert.deepEqual(revision.result, expected);
  return { longUnits: long.length, stale: revision.stale, outputs: digest(results) };
};

await withHost(model, false, async (app) => {
  for (const { view, rows } of panel) {
    await checkpoint(view, async () => {
      const { results, environment, timing } = await scan(
        app,
        rows.map(({ input }) => ({ input, forget: true })),
      );
      assert.equal(timing, null);
      assert.equal(results.length, rows.length);
      return {
        environment,
        version: app.version,
        worker: app.worker,
        outputs: digest(results),
        scores: rows.map((row, i) => finalScore(row, results[i]!)),
      };
    });
  }
  await checkpoint("behavior", () => behavior(app));
  await checkpoint("edits", () => editStudy(app));
});
