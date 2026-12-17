import type { Inference } from "../benchmark/v1/inference.ts";

export const models = ["rules", "gliner-x-small", "nym-small", "nym"] as const;
export type Model = (typeof models)[number];

export const predictor = async (model: Model): Promise<Inference> => {
  if (model === "rules") return async () => [];
  const { load } = await import("../benchmark/v1/inference.ts");
  return load(model);
};
