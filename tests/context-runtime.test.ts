import { expect, it } from "vite-plus/test";
import { runtimeComparison, runtimeStudy } from "../scripts/studies/context-runtime.ts";
import { contextTargets, suffixes } from "../scripts/studies/matched-context.ts";

const target = contextTargets()[0]!;
const full = "1".repeat(target.end - target.start);
const none = "0".repeat(full.length);
const hit = { raw: full, resolved: full, geometry: "A", predictions: "a" };
const stable = () =>
  Array.from({ length: suffixes.length + 1 }, () => ({ native: hit, wasm: hit }));

it("counts changed targets once and reports repeat drift outside the paired rates", () => {
  const pairs = stable();
  const absent = { ...hit, raw: none, resolved: none, geometry: "B", predictions: "b" };
  pairs[1] = { native: absent, wasm: hit };
  pairs[2] = { native: hit, wasm: absent };
  pairs[pairs.length - 1] = { native: absent, wasm: hit };
  const { raw, resolved } = runtimeComparison(target, pairs);
  expect(raw).toMatchObject({
    comparisons: 32,
    masksChanged: 2,
    targetsChanged: 1,
    corrected: 1,
    regressed: 1,
    unstableBoth: 1,
    nativeRepeatChanges: 1,
    wasmRepeatChanges: 0,
    fullToNone: 1,
    noneToFull: 1,
  });
  expect(resolved).toEqual(raw);
});
it("separates changed scores from changed spans when raw coverage agrees", () => {
  const pairs = stable();
  pairs[0] = { native: hit, wasm: { ...hit, resolved: none, predictions: "b" } };
  pairs[3] = { native: hit, wasm: { ...hit, resolved: none, predictions: "c", geometry: "B" } };
  const { raw, resolved } = runtimeComparison(target, pairs);
  expect(raw.stableBoth).toBe(1);
  expect(resolved).toMatchObject({
    sameRawNewGeometry: 1,
    scoresOnly: 1,
    unstableWasmOnly: 1,
    regressed: 2,
  });
});
it("fails on incomplete inference or a nondeterministic resolver", async () => {
  const pairs = stable();
  pairs[2] = { native: hit, wasm: { ...hit, resolved: none } };
  expect(() => runtimeComparison(target, pairs)).toThrow("identical predictions");
  expect(() => runtimeComparison(target, pairs.slice(1))).toThrow("repeat");
  await expect(
    runtimeStudy(
      [target],
      async () => [],
      async () => null,
    ),
  ).rejects.toThrow("Incomplete");
});
