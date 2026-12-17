import { models } from "../../../src/core/detect/semantic/models.ts";
import { candidates } from "../models.ts";

const classifier = (repo: string, revision: string, weights: string, prefix = "") => ({
  repo,
  revision,
  files: [prefix + "config.json", prefix + "tokenizer.json", "tokenizer_config.json", weights],
});
const previous = (id: string) => {
  const { repo, revision, weights } = candidates.get(id)!;
  return classifier(repo, revision, "onnx/" + weights);
};
const gliner = (id: string) => {
  const { source } = models[id]!;
  return {
    repo: source.repo,
    revision: source.revision,
    files: source.files.map((file) => file.path),
  };
};
export const backends = {
  "gliner-x-small": gliner("gliner-x-small"),
  "pii-small": previous("pii-small"),
  "pii-large": previous("pii-large"),
  baltic: previous("baltic"),
  "pii-nano": classifier(
    "newmean-ai/pii-nano",
    "7dcc20b0c5cd0db24facd0b3d79c5e6e9afe491b",
    "onnx/model_q4e.onnx",
  ),
  "pii-medium": classifier(
    "newmean-ai/pii-medium",
    "813f0869df389921dfecb84bc6e2e472060680c8",
    "onnx/model_q4e.onnx",
  ),
  "nym-small": classifier(
    "Wismut/nym-pii-multilingual-small",
    "4348999cd3c2e20c49615e9af7c6bbb45b64cd85",
    "int8/model_int8.onnx",
    "int8/",
  ),
  nym: classifier(
    "Wismut/nym-pii-multilingual",
    "0ed0242d67a30ca6a83e5f118506ff1e1daf83ca",
    "int8/model_int8.onnx",
    "int8/",
  ),
  "gliner-multi-pii": gliner("gliner-multi-pii"),
  multilang: classifier(
    "onnx-community/multilang-pii-ner-ONNX",
    "730c579658f8258600cc8a069b2fad1615289201",
    "onnx/model_quantized.onnx",
  ),
  privacy: {
    repo: "openai/privacy-filter",
    revision: "7ffa9a043d54d1be65afb281eddf0ffbe629385b",
    files: [
      "config.json",
      "tokenizer.json",
      "tokenizer_config.json",
      "viterbi_calibration.json",
      "onnx/model_q4.onnx",
      "onnx/model_q4.onnx_data",
    ],
  },
};
export type Backend = keyof typeof backends;
export const directory = (id: Backend) =>
  id === "gliner-x-small" ? "public/models/" + id : ".benchmark/" + backends[id].repo;
