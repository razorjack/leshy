type Inference = (ids: number[]) => Promise<Float32Array>;

// The model sees exactly these IDs and an all-ones attention mask.
// Reuse logits only. Each revision decodes offsets against its own text.
export const windowCache = (infer: Inference, limit = 32) => {
  let previous = new Map<string, Float32Array>();
  let generation = 0;
  let active: Map<string, Float32Array> | undefined;
  const forget = () => {
    generation++;
    active?.clear();
    active = undefined;
    previous.clear();
  };
  const begin = () => {
    if (active) throw Error("Concurrent Nym cache request");
    const revision = generation;
    const current = new Map<string, Float32Array>();
    active = current;
    let hits = 0;
    let misses = 0;
    const check = () => {
      if (revision !== generation || active !== current) throw Error("Stale Nym request");
    };
    const run = async (ids: number[]) => {
      check();
      const key = ids.join(",");
      const prior = current.get(key) ?? previous.get(key);
      if (prior) hits++;
      else misses++;
      const logits = prior ?? (await infer(ids));
      check();
      if (current.size < limit) current.set(key, logits);
      return logits;
    };
    const finish = () => {
      check();
      previous = current;
      active = undefined;
      return { hits, misses };
    };
    return { run, finish };
  };
  return { begin, forget };
};
