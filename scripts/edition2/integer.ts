/// <reference types="node" />
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import * as native from "onnxruntime-node";
import schema from "../../node_modules/onnxruntime-web/lib/onnxjs/ort-schema/protobuf/onnx.js";

const { onnx } = schema;
const { INT8, UINT8, INT32 } = onnx.TensorProto.DataType;

// On the pinned graphs the weight and its zero point have no other consumers.
// (w + 128) - (z + 128) preserves every centered integer exactly.
export const shift = (graph: schema.onnx.IGraphProto) => {
  const nodes = graph.node!.filter((n) => n.opType === "MatMulInteger");
  const targets = new Set(nodes.flatMap((n) => [n.input![1], n.input![3]]));
  const values = graph.initializer!.filter((t) => targets.has(t.name!));
  const uses = graph.node!.flatMap((n) => n.input!.filter((name) => targets.has(name)));
  if (
    !nodes.length ||
    nodes.some((n) => !n.input?.[1] || !n.input[3]) ||
    targets.size !== nodes.length * 2 ||
    uses.length !== targets.size ||
    values.length !== targets.size
  )
    throw Error("Expected private weight and zero point per MatMulInteger");
  for (const tensor of values) {
    if (tensor.dataType !== INT8) throw Error("Expected int8 initializer");
    tensor.dataType = UINT8;
    const bytes = tensor.rawData;
    if (bytes?.length) {
      // Flipping the sign bit adds 128 to the signed value in two's complement.
      for (let i = 0; i < bytes.length; i++) bytes[i] = bytes[i]! ^ 128;
    } else if (tensor.int32Data?.length) {
      tensor.int32Data = tensor.int32Data.map((value) => value + 128);
    } else throw Error("Unsupported tensor storage");
  }
  return nodes.length;
};

export const control = async (unsigned: boolean) => {
  const shape = (name: string, elemType: number) => ({
    name,
    type: { tensorType: { elemType, shape: { dim: [{ dimValue: 16 }, { dimValue: 16 }] } } },
  });
  const model = onnx.ModelProto.create({
    irVersion: 8,
    opsetImport: [{ version: 13 }],
    graph: {
      name: "paired-products",
      input: [shape("a", UINT8)],
      output: [shape("y", INT32)],
      node: [{ opType: "MatMulInteger", input: ["a", "w", "az", "wz"], output: ["y"] }],
      initializer: [
        { name: "w", dataType: INT8, dims: [16, 16], rawData: new Uint8Array(256).fill(127) },
        { name: "az", dataType: UINT8, dims: [], int32Data: [0] },
        { name: "wz", dataType: INT8, dims: [], int32Data: [0] },
      ],
    },
  });
  if (unsigned) shift(model.graph!);
  const session = await native.InferenceSession.create(onnx.ModelProto.encode(model).finish(), {
    intraOpNumThreads: 2,
    interOpNumThreads: 1,
  });
  const result = await session.run({
    a: new native.Tensor("uint8", new Uint8Array(256).fill(255), [16, 16]),
  });
  await session.release();
  const values = result.y!.data;
  if (
    !(values instanceof Int32Array) ||
    values.length !== 256 ||
    !values.every((v) => v === values[0])
  )
    throw Error("Unexpected control");
  return values[0]!;
};

export { Tensor } from "onnxruntime-node";
export const graphs: { mode: string; nodes: number; sha256: string }[] = [];
let active: native.InferenceSession | undefined;
export const close = async () => {
  if (!active) throw Error("Expected instrumented session");
  await active.release();
  active = undefined;
};
export const InferenceSession = {
  create: async (path: string, options: native.InferenceSession.SessionOptions) => {
    if (active || graphs.length > 1) throw Error("Unexpected session");
    const model = onnx.ModelProto.decode(readFileSync(path));
    const unsigned = graphs.length === 1;
    const nodes = unsigned ? shift(model.graph!) : 0;
    const bytes = onnx.ModelProto.encode(model).finish();
    graphs.push({
      mode: unsigned ? "unsigned" : "roundtrip",
      nodes,
      sha256: createHash("sha256").update(bytes).digest("hex"),
    });
    active = await native.InferenceSession.create(bytes, options);
    return active;
  },
};
