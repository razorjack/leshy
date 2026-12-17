import scores from "../../../docs/evaluation/scores.csv?raw";

const [header, ...rows] = scores.trim().split("\n");
const columns = header!.split(",");

const overall = (model: string) => {
  const row = rows.find((line) => line.startsWith(model + ",overall,all,"));
  if (!row) throw new Error("Missing benchmark for " + model);
  const cells = row.split(",");
  const count = (column: string): number => {
    const cell = Number(cells[columns.indexOf(column)]);
    if (!Number.isInteger(cell)) throw new Error("Missing benchmark count for " + column);
    return cell;
  };
  const full = count("full");
  const partial = count("partial");
  const missed = count("missed");
  const total = full + partial + missed;
  return {
    documents: count("documents"),
    full,
    partial,
    missed,
    total,
    coverage: ((100 * full) / total).toFixed(2) + "%",
  };
};

export const desktop = overall("gliner-x-small");
export const demo = overall("pii-small");
export const { documents, full, partial, missed, total } = desktop;
