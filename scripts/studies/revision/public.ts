import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { BudgetPredictions } from "../budget-capture.ts";
import { digest } from "../../climb/score.ts";
import { inputs } from "../../edition2/application.ts";

export const application = (file: string) => {
  const rows = inputs().panel.flatMap(({ view, rows }) =>
    rows.map((r, i) => ({ ...r, id: view + "/" + i, view })),
  );
  const batch = JSON.parse(readFileSync(file, "utf8")) as {
    data: BudgetPredictions[];
    corpus: string;
    hash: string;
  };
  assert.equal(batch.corpus, digest(rows));
  assert.equal(batch.hash, digest(batch.data));
  return rows.map((row, index) => ({ row, data: batch.data[index]! }));
};
