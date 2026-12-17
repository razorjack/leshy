import scores from "../../../docs/evaluation/scores.csv?raw";

/** The shipped model's overall row of the detection benchmark (docs/evaluation/README.md). */

const MODEL_ROW = "gliner-x-small,overall,all,";

const [header, ...rows] = scores.trim().split("\n");
const row = rows.find((line) => line.startsWith(MODEL_ROW));
if (!header || !row) throw new Error(`docs/evaluation/scores.csv has no row ${MODEL_ROW}`);

const columns = header.split(",");
const cells = row.split(",");
const count = (column: string): number => {
  const cell = Number(cells[columns.indexOf(column)]);
  if (!Number.isInteger(cell)) throw new Error(`scores.csv has no count ${column}`);
  return cell;
};

export const documents = count("documents");
export const full = count("full");
export const partial = count("partial");
export const missed = count("missed");
export const total = full + partial + missed;
