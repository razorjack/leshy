export const candidates = new Map([
  [
    "pii-large",
    {
      repo: "newmean-ai/pii-large",
      revision: "1434be9ffb6f789468acdfedde9faedaae6f297e",
      weights: "model_q4e.onnx",
    },
  ],
  [
    "pii-small",
    {
      repo: "newmean-ai/pii-small",
      revision: "8bc82e6df72c0066f959ebac8e61512500cb69cb",
      weights: "model_q4.onnx",
    },
  ],
  [
    "baltic",
    {
      repo: "balticml/mmbert-small-pii-redaction",
      revision: "6187c0de687948ba66a4b5bcbdea8aeb4edab1e5",
      weights: "model_quantized.onnx",
    },
  ],
]);
