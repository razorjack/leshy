import { readFileSync } from "node:fs";
import { expect, it } from "vite-plus/test";
import { shift } from "../scripts/edition2/integer.ts";
import { sources } from "../scripts/climb/identity.ts";

const read = (file: string) => JSON.parse(readFileSync("docs/research/" + file + ".json", "utf8"));
const arm = read("edition2/arm64"),
  x64 = read("edition2/x64");
const models = ["baltic", "gliner-multi-pii", "gliner-x-small", "multilang"];
const screens = [read("worker-pilot/arm64-screen"), read("worker-pilot/x64-screen")];
const pilot = (host: number, id: string) =>
  screens[host].quality.find((row: { id: string }) => row.id === id);

it("binds each native replay to the worker pilot and isolates the first differing stage", () => {
  const probe = sources(["scripts/edition2/probe.ts", "scripts/edition2/runtime.ts"]);
  for (const [index, id] of models.entries()) {
    const a = arm.data[index],
      b = x64.data[index];
    for (const [host, row] of [a, b].entries()) {
      const { meta } = screens[host];
      const { floor, ...baseline } = pilot(host, id);
      expect(row).toMatchObject({
        id,
        probe,
        floor,
        repeats: 2,
        source: meta.source,
        corpus: meta.corpus,
        weights: meta.weights,
        host: meta.host,
        webVersion: meta.host.ort,
      });
      expect({ id, ...row.native2 }).toMatchObject(baseline);
      expect(row.native2).toEqual(row.native1);
      expect(row.threads).toMatchObject({
        maxAbs: 0,
        changedLogits: 0,
        changedText: 0,
        changedRanges: 0,
      });
      expect(row.native1.calls).toBe(60);
      expect(row.native1.feeds).toBe(row.wasm1.feeds);
      expect(row.backend.values).toBe(row.threads.values);
      expect(row.backend.changedText).toBeGreaterThan(0);
    }
    expect(a.labels).toBe(b.labels);
    expect(a.native1.feeds).toBe(b.native1.feeds);
    for (const field of ["logits", "scores", "ranges", "outputs", "text"])
      expect(a.native1[field]).not.toBe(b.native1[field]);
    expect(a.wasm1).toEqual(b.wasm1);
  }
  expect(arm.data[1].backend).toMatchObject({ changedRanges: 23, changedText: 10 });
  expect(x64.data[1].backend).toMatchObject({ changedRanges: 60, changedText: 37 });
  expect(x64.data[1].wasm1.pipeline).toMatchObject({ full: 63, partial: 1, missed: 17 });
});

it("checks serialization, paired-product arithmetic and the negative control", () => {
  const probe = sources([
    "scripts/edition2/encoding.ts",
    "scripts/edition2/integer.ts",
    "node_modules/onnxruntime-web/lib/onnxjs/ort-schema/protobuf/onnx.js",
  ]);
  for (const [i, id] of ["gliner-multi-pii", "multilang"].entries()) {
    const a = arm.controls[i],
      b = x64.controls[i];
    for (const [host, row] of [a, b].entries()) {
      const { meta } = screens[host];
      expect(row).toMatchObject({
        id,
        probe,
        source: meta.source,
        corpus: meta.corpus,
        host: meta.host,
      });
      expect(row.roundtrip).toEqual(pilot(host, id));
      expect(row.arithmetic).toEqual({
        exact: 16 * 255 * 127,
        saturated: 8 * 32767,
        signed: host === 0 ? 16 * 255 * 127 : 8 * 32767,
        unsigned: 16 * 255 * 127,
      });
    }
    expect(a.graphs).toEqual(b.graphs);
    expect(a.graphs[1].nodes).toBe(i === 0 ? 81 : 73);
    expect(a.unsigned).toEqual(a.roundtrip);
  }
  expect(x64.controls[0].unsigned.pipeline).toMatchObject({
    full: 66,
    partial: 1,
    missed: 14,
    falseAlarms: 3,
  });
  expect(x64.controls[1].unsigned).toEqual(x64.controls[1].roundtrip);
});

it("preserves centered values at both signed limits and refuses shared tensors", () => {
  const weights = { name: "w", dataType: 3, rawData: Uint8Array.of(128, 255, 0, 127) };
  const zeros = { name: "z", dataType: 3, int32Data: [-2] };
  const op = { opType: "MatMulInteger", input: ["a", "w", "az", "z"] };
  const graph = { node: [op], initializer: [weights, zeros] };
  expect(() => shift({ ...graph, node: [op, { opType: "Identity", input: ["w"] }] })).toThrow(
    /private/,
  );
  expect(shift(graph)).toBe(1);
  expect(Array.from(weights.rawData, (x) => x - zeros.int32Data[0]!)).toEqual([-126, 1, 2, 129]);
  expect([weights.dataType, zeros.dataType]).toEqual([2, 2]);
});

it("reconciles the 540-case replication with the pilot and checks changes in both directions", () => {
  const replication = read("edition2/replication");
  const mac = read("edition2/arm-replay").results[2];
  const ryzen = read("edition2/bridge").results.find(
    (r: { model: string; split: string }) => r.model === "gliner-multi-pii" && r.split === "fresh",
  );
  const probe = sources(["scripts/edition2/replicate.ts", "scripts/edition2/integer.ts"]);
  for (const [run, host, overall] of [
    [replication.arm64, arm, mac],
    [replication.x64, x64, ryzen],
  ]) {
    const sample = host.data[1];
    expect(run).toMatchObject({
      probe,
      source: sample.source,
      host: sample.host,
      graphs: host.controls[0].graphs,
    });
    const left = run.signed.pipeline,
      right = run.unsigned.pipeline;
    for (const field of Object.keys(overall.after))
      expect(left[field] + sample.native2.pipeline[field]).toBe(overall.after[field]);
    for (const score of [left, right]) {
      expect(score.documents).toBe(540);
      expect(score.negatives).toBe(162);
      expect(score.full + score.partial + score.missed).toBe(729);
    }
    const change = run.changes;
    expect(change.newFull - change.lostFull).toBe(right.full - left.full);
    expect(change.recovered - change.newMiss).toBe(left.missed - right.missed);
    expect(change.gained - change.lost).toBe(left.exposed - right.exposed);
  }
  expect(replication.arm64.corpus).toBe(replication.x64.corpus);
  expect(replication.arm64.signed).toEqual(replication.arm64.unsigned);
  expect(replication.x64.changes).toEqual({
    text: 358,
    newFull: 190,
    lostFull: 41,
    newMiss: 51,
    recovered: 187,
    gained: 2738,
    lost: 832,
  });
});
