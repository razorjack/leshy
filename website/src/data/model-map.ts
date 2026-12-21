export const axes = {
  mb: { label: "Model size (MB)", low: 3, high: 1300, ticks: [5, 10, 30, 100, 300, 1000] },
  alarms: { label: "False alarms (of 94)", low: 0, high: 94, ticks: [0, 20, 40, 60, 80, 94] },
  median: { label: "Median latency (ms)", low: 4, high: 550, ticks: [5, 10, 30, 100, 300, 500] },
  peak: {
    label: "Peak memory (MiB)",
    low: 200,
    high: 2100,
    ticks: [250, 350, 500, 750, 1200, 1800],
  },
};
export type Axis = keyof typeof axes;
export type Stage = "raw" | "final";
export const position = (key: Axis, value: number) => {
  const { low, high } = axes[key];
  if (key === "alarms") return (100 * value) / high;
  return (100 * Math.log(value / low)) / Math.log(high / low);
};
export const height = (stage: Stage, coverage: number) =>
  ((100 - coverage) * 100) / (stage === "final" ? 50 : 80);
