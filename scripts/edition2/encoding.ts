import { registerHooks } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { sources } from "../climb/identity.ts";
import { digest } from "../climb/score.ts";
import { hardware, sourceHash } from "../worker/plan.ts";
import { close, control, graphs } from "./integer.ts";

const id = process.argv[2];
const run = process.argv[3];
if ((id !== "gliner-multi-pii" && id !== "multilang") || !run || !/^[a-z0-9_-]+$/.test(run))
  throw Error("Expected signed model and run name");
const hook = registerHooks({
  resolve(specifier, context, next) {
    if (
      specifier === "onnxruntime-node" &&
      context.parentURL?.endsWith(".ts") &&
      context.parentURL.includes("/scripts/")
    )
      return { url: new URL("./integer.ts", import.meta.url).href, shortCircuit: true };
    return next(specifier, context);
  },
});
const { compute, examples } = await import("../worker/work.ts");
hook.deregister();
const rows = examples("screen");
const evaluate = async () => {
  const result = await compute()({
    task: { index: 0, start: 0, end: rows.length, model: id },
    rows,
    threads: 2,
  });
  await close();
  if (!("screen" in result)) throw Error("Expected screen");
  const { durations, ...quality } = result.screen;
  if (durations.length !== rows.length) throw Error("Incomplete screen");
  return quality;
};
const arithmetic = {
  exact: 16 * 255 * 127,
  saturated: 8 * 32767,
  signed: await control(false),
  unsigned: await control(true),
};
const roundtrip = await evaluate();
const unsigned = await evaluate();
const result = {
  id,
  host: hardware(),
  source: sourceHash(),
  corpus: digest(rows),
  probe: sources([
    "scripts/edition2/encoding.ts",
    "scripts/edition2/integer.ts",
    "node_modules/onnxruntime-web/lib/onnxjs/ort-schema/protobuf/onnx.js",
  ]),
  arithmetic,
  graphs,
  roundtrip,
  unsigned,
};
const dir = ".benchmark/edition2/" + run;
mkdirSync(dir, { recursive: true });
writeFileSync(dir + "/" + id + ".json", JSON.stringify(result, null, 2) + "\n", { flag: "wx" });
console.log(id, arithmetic, roundtrip.pipeline.full, unsigned.pipeline.full);
