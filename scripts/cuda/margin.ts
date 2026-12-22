import { mkdirSync, readFileSync, readdirSync } from "node:fs";
import { Tokenizer } from "@huggingface/tokenizers";
import { InferenceSession, type Tensor } from "onnxruntime-node";
import { tensor } from "../benchmark/classifier.ts";
import { directory as modelDirectory } from "../benchmark/v1/models.ts";
import { verifyWeights } from "../climb/identity.ts";
import { nymUnits } from "../climb/nym.ts";
import { digest } from "../climb/score.ts";
import { split, stack } from "./batch.ts";
import { stress } from "./corpus.ts";
import { directory, distribute, plan } from "./plan.ts";
import { operators } from "./runtime.ts";

const assets = modelDirectory("nym-small") + "/";
const read = <T>(path: string): T => JSON.parse(readFileSync(path, "utf8")) as T;

// Retrospective probe of the ambiguous label in the stress matrix.
const probe = () => {
  const cases = stress();
  const inputs = cases.map(({ input }, index) => ({ input, index }));
  const { lanes } = plan(["nym", "cuda", "stress", "16", "1", "2", "length"]);
  const ordered = distribute(inputs, lanes)[0]!;
  const index = cases.findIndex((c) => c.id === "cuda-13-adjacent");
  const place = ordered.findIndex((item) => item.index === index);
  if (place < 0) throw Error("Missing case");
  const base = place - (place % 16);
  const tokenizer = new Tokenizer(
    read(assets + "tokenizer.json"),
    read(assets + "tokenizer_config.json"),
  );
  const rows = ordered.slice(base, base + 16).map(({ input }) => {
    const { ids, tokens } = tokenizer.encode(input);
    if (ids.length > 256) throw Error("Expected one primary window");
    return {
      feeds: { input_ids: tensor(ids), attention_mask: tensor(ids.map(() => 1)) },
      units: nymUnits(input, tokens),
    };
  });
  const selected = rows[place - base]!;
  const unit = selected.units.find((item) => item.start <= 38 && item.end > 38);
  if (!unit) throw Error("Missing token");
  return {
    feeds: rows.map((r) => r.feeds),
    slot: place - base,
    position: unit.position,
    corpus: digest(cases),
  };
};

const device = process.argv[2];
if (device !== "cpu" && device !== "cuda") throw Error("Select cpu or cuda");
const dir = directory(process.env.LESHY_RUN ?? "");
mkdirSync(".benchmark/cuda-runs", { recursive: true });
mkdirSync(dir);
await verifyWeights("nym-small");
const session = await InferenceSession.create(assets + "model_int8.onnx", {
  executionProviders: device === "cuda" ? ["cuda", "cpu"] : ["cpu"],
  intraOpNumThreads: device === "cpu" ? 1 : 2,
  interOpNumThreads: 1,
  enableProfiling: true,
  profileFilePrefix: dir + "/warm",
});
const { feeds, slot, position, corpus } = probe();
const tags = Object.values(
  read<{ id2label: Record<string, string> }>(assets + "config.json").id2label,
);

const observe = async (rows: Record<string, Tensor>[], target: number) => {
  const batch = stack(rows);
  const logits = split(rows, (await session.run(batch)).logits!)[target]!;
  const scores = logits.subarray(position * tags.length, (position + 1) * tags.length);
  const ranked = tags
    .map((tag, i) => ({ tag, logit: scores[i]! }))
    .sort((a, b) => b.logit - a.logit);
  const first = ranked[0]!,
    second = ranked[1]!;
  const confidence = 1 / scores.reduce((a, s) => a + Math.exp(s - first.logit), 0);
  return {
    shape: batch.input_ids!.dims,
    first,
    second,
    margin: first.logit - second.logit,
    confidence,
  };
};

try {
  const single = await observe([feeds[slot]!], 0);
  const grouped = await observe(feeds, slot);
  const repeat = await observe(feeds, slot);
  if (digest(repeat) !== digest(grouped)) throw Error("Unstable batch");
  session.endProfiling();
  const file = readdirSync(dir).find((name) => name.startsWith("warm"));
  if (!file) throw Error("Missing profile");
  const profile = operators(read(dir + "/" + file), device);
  console.log(
    JSON.stringify(
      {
        device,
        override: process.env.NVIDIA_TF32_OVERRIDE ?? null,
        corpus,
        single,
        grouped,
        profile,
      },
      null,
      2,
    ),
  );
} finally {
  await session.release();
}
