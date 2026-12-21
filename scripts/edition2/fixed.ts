import * as native from "onnxruntime-node";

export { Tensor } from "onnxruntime-node";
export let sessions = 0;
// The archived adapter did not expose a thread count.
export const InferenceSession = {
  create: (path: string, options?: object) => {
    if (options && Object.keys(options).length) throw Error("Unexpected archived options");
    sessions++;
    return native.InferenceSession.create(path, { intraOpNumThreads: 2, interOpNumThreads: 1 });
  },
};
