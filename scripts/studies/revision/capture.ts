import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { digest } from "../../climb/score.ts";
import { loadPaired } from "../coordinate-capture.ts";
import { scenarios, settings } from "./fixtures.ts";

type Pair = Awaited<ReturnType<Awaited<ReturnType<typeof loadPaired>>["pair"]>>;
const texts = (suite: string) =>
  scenarios(suite).map(({ row }) => {
    const { cells, singles } = settings(row);
    return [...cells, ...singles.flat()];
  });
export const capture = (file: string, suite: string) => {
  const batch = JSON.parse(readFileSync(file, "utf8")) as {
    corpus: string;
    hash: string;
    data: Pair[][];
  };
  assert.equal(batch.corpus, digest(texts(suite)));
  assert.equal(batch.hash, digest(batch.data));
  return batch.data;
};
if (import.meta.main) {
  const [file, suite] = process.argv.slice(2);
  assert(file && suite);
  const model = await loadPaired();
  const inputs = texts(suite);
  const data: Pair[][] = [];
  try {
    for (const group of inputs) {
      const list = [];
      for (const input of group) list.push(await model.pair(input));
      assert.deepEqual(await model.pair(group[0]!), list[0]);
      data.push(list);
      if (data.length % 96 === 0) console.log(suite, data.length);
    }
    const hash = digest(data),
      corpus = digest(inputs);
    writeFileSync(file, JSON.stringify({ corpus, hash, data }), { flag: "wx" });
    console.log(corpus, hash);
  } finally {
    await model.release();
  }
}
