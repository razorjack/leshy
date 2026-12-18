import { predict, restore } from "../climb/evaluate.ts";
import { repeatedPairs } from "./repeated-rows.ts";
import { loadShipping } from "./shipping.ts";

const infer = await loadShipping("demo");
let documents = 0;
let affected = 0;
let empty = 0;
for (const [, { input }] of repeatedPairs(1536)) {
  const predictions = await predict(input, infer);
  if (!predictions) throw new Error("Missing predictions");
  documents++;
  const nonempty = predictions.filter(({ start, end }) => start !== end);
  restore(input, nonempty);
  if (nonempty.length === predictions.length) continue;
  empty += predictions.length - nonempty.length;
  affected++;
}
console.log({ documents, affected, empty });
