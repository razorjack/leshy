export const cutoffs = [
  ...Array.from({ length: 20 }, (_, i) => i / 20),
  0.975,
  0.99,
  0.995,
  0.999,
  Infinity,
];

export const caps = [5, 10, 20, 35, 50];

export const folds = Array.from({ length: 16 }, (_, i) => ({
  layout: Math.floor(i / 4),
  group: i % 4,
}));

type Cell = { layout: number; group: number };

export const partition = (row: Cell, fold: Cell) => {
  const layout = row.layout % 4 === fold.layout;
  const group = row.group % 4 === fold.group;
  if (layout && group) return "test";
  if (!layout && !group) return "train";
  return "omit";
};

export interface Cost {
  controls: number;
  alarms: number;
  whole: number;
  partial: number;
}

export const selectFloor = <T extends Cost & { floor: number }>(trials: T[], cap: number) => {
  const feasible = trials.filter((t) => t.alarms * 100 <= cap * t.controls);
  return feasible.sort(
    (a, b) =>
      a.whole - b.whole || a.partial - b.partial || a.alarms - b.alarms || a.floor - b.floor,
  )[0];
};
