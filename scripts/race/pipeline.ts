import type { ResolvedConfig } from "../../src/core/config.ts";
import type { Span } from "../../src/core/types.ts";
import { policy } from "../climb/target.ts";

export const tracks = ["gliner", "nym", "union", "cascade"] as const;
export type Track = (typeof tracks)[number];
export type Model = "gliner" | "nym";
export type Parameters = Record<string, number>;
export interface Pipeline {
  config: ResolvedConfig;
  select: (input: string, read: (model: Model) => Span[]) => Span[];
}
export interface Candidate {
  defaults: Parameters;
  build: (settings: Parameters) => Pipeline;
}

export const nymPolicy = () => policy("nym-small");
export const cutoff = (spans: Span[], minimum: number) =>
  spans.filter((span) => span.score >= minimum);

export const parameters = (candidate: Candidate, overrides: Parameters) => {
  const values = { ...candidate.defaults, ...overrides };
  for (const [name, value] of Object.entries(values)) {
    if (
      !Object.hasOwn(candidate.defaults, name) ||
      !Number.isFinite(value) ||
      value < 0 ||
      value > 1
    )
      throw new Error("Unknown parameter or value outside [0,1]: " + name);
  }
  return values;
};

export const grid = (axes: string[], limit: number) => {
  if (!axes.length) throw new Error("Supply at least one search axis");
  let points: Parameters[] = [{}];
  for (const axis of axes) {
    const match = /^([a-zA-Z]\w*)=([\d.,]+)$/.exec(axis);
    if (!match || Object.hasOwn(points[0]!, match[1]!)) throw new Error("Invalid or repeated axis");
    const values = match[2]!.split(",");
    if (values.some((value) => !value || !Number.isFinite(Number(value))))
      throw new Error("Invalid search value");
    const numbers = [...new Set(values.map(Number))];
    if (points.length * numbers.length > limit)
      throw new Error("Grid exceeds remaining trial budget");
    points = points.flatMap((point) => numbers.map((value) => ({ ...point, [match[1]!]: value })));
  }
  return points;
};
