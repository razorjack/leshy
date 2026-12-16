import type { TokenizerStyle } from "./tokenizer.ts";

export interface ModelSpec {
  id: string;
  /** Filenames under /models/<id>/, fetched by scripts/fetch-model.ts. */
  files: { weights: string; tokenizer: string; tokenizerConfig: string };
  tokenizerStyle: TokenizerStyle;
  /** Prepended sequence token; null for encoders without CLS (mT5). */
  clsTokenId: number | null;
  maxWidth: number;
  approxSizeMB: number;
  /** Pinned HuggingFace source. Weights are self-hosted, never fetched from HF at runtime. */
  source: { repo: string; revision: string; files: SourceFile[] };
}

/** `sha256` is checked after a download and again before a desktop build. */
export interface SourceFile {
  path: string;
  sha256: string;
}

/**
 * Primary and alternative are both GLiNER span-mode models — swapping is a
 * config change, not a refactor. Benchmarked in scripts/spike; decision and
 * numbers in docs/adr/0001-pii-detection.md.
 */
export const models: Record<string, ModelSpec> = {
  "gliner-x-small": {
    id: "gliner-x-small",
    files: {
      weights: "model_quantized.onnx",
      tokenizer: "tokenizer.json",
      tokenizerConfig: "tokenizer_config.json",
    },
    tokenizerStyle: "mt5",
    clsTokenId: null,
    maxWidth: 12,
    approxSizeMB: 173,
    source: {
      repo: "knowledgator/gliner-x-small",
      revision: "d51a0984d11084a55f9df3899d9dbf7704f580f5",
      files: [
        {
          path: "onnx/model_quantized.onnx",
          sha256: "d76b3349fd4bfe44573221c0912ed459f432d14317552fdc65935dabcb833c4a",
        },
        {
          path: "tokenizer.json",
          sha256: "619d3790cf59a0e50afdf04239db19093568fbd8d806963e35d54a8fb71d099c",
        },
        {
          path: "tokenizer_config.json",
          sha256: "08540ea44a5b8bf6a155e89902698c642d623657996c6e4d898236b159589404",
        },
      ],
    },
  },
  "gliner-multi-pii": {
    id: "gliner-multi-pii",
    files: {
      weights: "model_quantized.onnx",
      tokenizer: "tokenizer.json",
      tokenizerConfig: "tokenizer_config.json",
    },
    tokenizerStyle: "mdeberta",
    clsTokenId: 1,
    maxWidth: 12,
    approxSizeMB: 349,
    source: {
      repo: "onnx-community/gliner_multi_pii-v1",
      revision: "2e0397a7e8a250d76c37122232b3cbde42c8d629",
      files: [
        {
          path: "onnx/model_quantized.onnx",
          sha256: "3efb3b91aef91ae11cd781126133063a33a2ffd7787ec73057bbd57a9781a7ab",
        },
        {
          path: "tokenizer.json",
          sha256: "914bd3c8fb7b525af9e23b60d0ec7b1248ddb2b99014efd9c02ebeb022f8cab7",
        },
        {
          path: "tokenizer_config.json",
          sha256: "78f866883daf7ee2bc400200a155cdbe9116ed0a6ed597ff573ea2c9862a89a6",
        },
      ],
    },
  },
};

export const DEFAULT_MODEL = "gliner-x-small";
