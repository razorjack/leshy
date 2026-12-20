import { expect, it } from "vite-plus/test";
import { windowCache } from "../scripts/studies/nym-cache.ts";

const echo = async (ids: number[]) => Float32Array.from(ids);

it("uses the complete sequence including boundaries and reuses only the last revision", async () => {
  const cache = windowCache(echo);
  const first = cache.begin();
  await first.run([1, 23]);
  await first.run([12, 3]);
  await first.run([1, 23]);
  expect(first.finish()).toEqual({ hits: 1, misses: 2 });
  const second = cache.begin();
  expect(await second.run([1, 23])).toEqual(Float32Array.of(1, 23));
  expect(second.finish()).toEqual({ hits: 1, misses: 0 });
  const third = cache.begin();
  await third.run([12, 3]);
  expect(third.finish()).toEqual({ hits: 0, misses: 1 });
});

it("bounds retention and drops windows on forget during inference", async () => {
  const cache = windowCache(echo, 1);
  const first = cache.begin();
  await first.run([1]);
  await first.run([2]);
  first.finish();
  const second = cache.begin();
  await second.run([1]);
  await second.run([2]);
  expect(second.finish()).toEqual({ hits: 1, misses: 1 });
  const third = cache.begin();
  expect(() => cache.begin()).toThrow("Concurrent");
  const pending = third.run([3]);
  cache.forget();
  await expect(pending).rejects.toThrow("Stale");
  expect(() => third.finish()).toThrow("Stale");
  const next = cache.begin();
  await next.run([1]);
  await next.run([3]);
  expect(next.finish()).toEqual({ hits: 0, misses: 2 });
});
