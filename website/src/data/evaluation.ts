import applications from "../../../docs/evaluation/v2/application.csv?raw";
import { read } from "./benchmark-csv.ts";

export const workers = [
  { id: "gliner", label: "Desktop · GLiNER X-Small" },
  { id: "nym", label: "Experimental · Nym Small" },
  { id: "demo", label: "Demo · Newmean Small" },
];
export const views = [
  { id: "plain", label: "Plain text" },
  { id: "block", label: "Whole block colored" },
  { id: "target", label: "Values highlighted" },
  { id: "early", label: "Early in log" },
  { id: "late", label: "Late in log" },
];

const rows = read(applications);
export const score = (model: string, view: string) => {
  const match = rows.filter(({ cell }) => cell("model") === model && cell("view") === view);
  if (match.length !== 1) throw Error("Missing or repeated worker score");
  const { number } = match[0]!;
  const full = number("full");
  const partial = number("partial");
  const missed = number("whole");
  const total = full + partial + missed;
  if (total !== 139 || number("positive") !== 96 || number("clean") !== 96)
    throw Error("Unexpected application panel");
  return {
    full,
    partial,
    missed,
    total,
    coverage: ((100 * full) / total).toFixed(1) + "%",
    alarms: number("alarms"),
    exposed: number("exposed"),
    damaged: number("damaged"),
  };
};
export const desktop = score("gliner", "plain");
export const demo = score("demo", "plain");
