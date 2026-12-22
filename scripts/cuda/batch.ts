import { Tensor } from "onnxruntime-node";

export type Feeds = Record<string, Tensor>;

const pad = (tensors: Tensor[]) => {
  const first = tensors[0]!;
  const width = Math.max(...tensors.map((t) => t.dims[1]!));
  const tail = first.dims.slice(2);
  const dims = [tensors.length, width, ...tail];
  const stride = width * tail.reduce((a, b) => a * b, 1);
  const length = stride * tensors.length;
  if (first.type === "bool") {
    const data = new Uint8Array(length);
    tensors.forEach((t, i) => data.set(t.data as Uint8Array, i * stride));
    return new Tensor("bool", data, dims);
  }
  if (first.type !== "int64") throw Error("Unexpected input type");
  const data = new BigInt64Array(length);
  tensors.forEach((t, i) => data.set(t.data as BigInt64Array, i * stride));
  return new Tensor("int64", data, dims);
};

export const stack = (rows: Feeds[]): Feeds => {
  if (rows.length === 1) return rows[0]!;
  return Object.fromEntries(
    Object.keys(rows[0]!).map((key) => [key, pad(rows.map((row) => row[key]!))]),
  );
};

export const split = (rows: Feeds[], logits: Tensor) => {
  const { data, dims } = logits;
  const lengths = rows.map((row) => Number(row.text_lengths?.data[0] ?? row.input_ids!.dims[1]));
  const width = Math.max(...lengths);
  if (
    !(data instanceof Float32Array) ||
    dims[0] !== rows.length ||
    dims[1] !== width ||
    !data.every(Number.isFinite)
  )
    throw Error("Invalid logits");
  const stride = data.length / rows.length;
  return lengths.map((length, i) =>
    data.subarray(i * stride, i * stride + (length * stride) / width),
  );
};

interface Request {
  feeds: Feeds;
  resolve: (data: Float32Array) => void;
  reject: (error: unknown) => void;
}

export const partition = (widths: number[], budget: number) => {
  const order = widths.map((_, i) => i);
  if (!budget) return [order];
  order.sort((a, b) => widths[b]! - widths[a]!);
  const groups: number[][] = [];
  for (const index of order) {
    const group = groups.at(-1);
    if (widths[index]! > budget) throw Error("Window exceeds token budget");
    if (!group || (group.length + 1) * widths[group[0]!]! > budget) groups.push([index]);
    else group.push(index);
  }
  return groups;
};

// A document can issue multiple sequential windows or a second name pass.
// Flush partial groups too, so no document waits for a finished peer.
export const batcher = (run: (feeds: Feeds) => Promise<Tensor>, limit: number, budget = 0) => {
  let pending: Request[] = [];
  const sizes: number[] = [];
  const tokens: { actual: number; padded: number }[] = [];
  const flush = async () => {
    const batch = pending;
    pending = [];
    try {
      if (batch.length > limit) throw Error("Batch overflow");
      const widths = batch.map((item) => item.feeds.input_ids!.dims[1]!);
      const groups = partition(widths, budget);
      const data = new Map<number, Float32Array>();
      for (const indices of groups) {
        const rows = indices.map((i) => batch[i]!.feeds);
        const feeds = stack(rows);
        const outputs = split(rows, await run(feeds));
        sizes.push(rows.length);
        tokens.push({
          actual: indices.reduce((n, i) => n + widths[i]!, 0),
          padded: feeds.input_ids!.data.length,
        });
        indices.forEach((index, i) => data.set(index, outputs[i]!));
      }
      batch.forEach((item, i) => item.resolve(data.get(i)!));
    } catch (error) {
      batch.forEach((item) => item.reject(error));
    }
  };
  const submit = (feeds: Feeds) =>
    new Promise<Float32Array>((resolve, reject) => {
      pending.push({ feeds, resolve, reject });
      if (pending.length === 1) setImmediate(() => void flush());
    });
  return { submit, sizes, tokens };
};
