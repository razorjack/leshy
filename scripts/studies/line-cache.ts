/// <reference types="node" />
import { writeFileSync } from "node:fs";
import { predict } from "../climb/evaluate.ts";
import { digest } from "../climb/score.ts";
import { loadModels } from "../race/cache.ts";
import { desktopCases } from "./desktop-choice.ts";
import { linesForReading } from "./local-reading.ts";
import { modelView } from "./style-projection.ts";

const [suite, destination] = process.argv.slice(2);
if (!suite || !destination) throw Error("Expected development suite and file");
const lines = new Set<string>();
for (const row of desktopCases(suite)) {
  for (const line of linesForReading(modelView(row.input).text)) lines.add(line.text);
}
const models = await loadModels();
const records = [];
for (const line of lines) {
  const pair = [await predict(line, models.gliner), await predict(line, models.nym)];
  if (pair.includes(null)) throw Error("Line inference failed");
  records.push([digest(line), pair]);
}
writeFileSync(destination, JSON.stringify({ records, hash: digest(records) }), { flag: "wx" });
console.log(suite, records.length, digest(records));
