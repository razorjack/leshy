import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { Tokenizer } from "@huggingface/tokenizers";
import { backends, directory } from "../benchmark/v1/models.ts";
import { nymInference } from "./nym.ts";
import type { Inference } from "../benchmark/v1/inference.ts";

export const models = ["rules", "gliner-x-small", "nym-small", "nym"] as const;
export type Model = (typeof models)[number];

export {
  completeSurname,
  nymSpans,
  nymUnits,
  recoverNames,
  technicalPredictions,
  trimDelimiter,
} from "./nym.ts";

export const nymSmall = async (intraOpNumThreads?: number): Promise<Inference> => {
  const ort = await import("onnxruntime-node");
  const { tensor } = await import("../benchmark/classifier.ts");
  const dir = directory("nym-small") + "/";
  const read = <T>(name: string): T => JSON.parse(readFileSync(dir + name + ".json", "utf8")) as T;
  const tokenizer = new Tokenizer(read("tokenizer"), read("tokenizer_config"));
  const labels = Object.values(read<{ id2label: Record<string, string> }>("config").id2label);
  const weights = backends["nym-small"].files.find((file) => file.endsWith(".onnx"))!;
  const session = await ort.InferenceSession.create(
    dir + basename(weights),
    intraOpNumThreads === undefined ? {} : { intraOpNumThreads, interOpNumThreads: 1 },
  );
  return nymInference(tokenizer, labels, async (ids) => {
    const result = await session.run({
      input_ids: tensor(ids),
      attention_mask: tensor(ids.map(() => 1)),
    });
    return result.logits?.data;
  });
};

export const predictor = async (model: Model): Promise<Inference> => {
  if (model === "rules") return async () => [];
  if (model === "nym-small") return nymSmall();
  const { load } = await import("../benchmark/v1/inference.ts");
  return load(model);
};
