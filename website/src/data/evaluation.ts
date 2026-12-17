import { select } from "./benchmarks.ts";

const original = (id: string) => {
  const row = select("legacy").find(({ model }) => model === id);
  if (row?.coverage == null) throw new Error("Missing benchmark for " + id);
  return { ...row, coverage: row.coverage.toFixed(2) + "%" };
};

export const desktop = original("gliner-x-small");
export const demo = original("pii-small");
export const { documents, full, partial, missed, total } = desktop;
