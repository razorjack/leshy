/// <reference types="node" />
import type { Case } from "../climb/data.ts";
import { desktopCases, type DesktopOutcome } from "./desktop-choice.ts";
import { desktopReport, readDesktopPass } from "./desktop-report.ts";

type Pass = ReturnType<typeof readDesktopPass>;
type State = "whole" | "fragment" | "covered";
type Grid = Map<string, State>;
type Pair = { type: string; left: Grid; right: Grid };
const state = (record: DesktopOutcome, index: number): State => {
  if (record.wholeIndexes.includes(index)) return "whole";
  if (record.partialIndexes.includes(index)) return "fragment";
  return "covered";
};

// A value is exposed if any one of its mentions is exposed in this rendering.
const include = (grid: Grid, key: string, value: State) => {
  const prior = grid.get(key);
  if (!prior || prior === "covered" || value === "whole") grid.set(key, value);
};

const grids = (rows: Case[], a: Pass, b: Pass, byValue: boolean) => {
  const pairs = new Map<string, Pair>();
  for (const [i, row] of rows.entries()) {
    const [, id, position] = row.id.split("/");
    for (const [j, mark] of row.gold.entries()) {
      const value = row.input.slice(mark.start, mark.end);
      const key = JSON.stringify([mark.type, value, byValue ? null : [id, j]]);
      const pair = pairs.get(key) ?? { type: mark.type, left: new Map(), right: new Map() };
      const cell = position + "/" + row.format;
      include(pair.left, cell, state(a.records[i]!, j));
      include(pair.right, cell, state(b.records[i]!, j));
      pairs.set(key, pair);
    }
  }
  return Array.from(pairs.values());
};

const summary = (grid: Grid) => {
  const at = (position: string, style: string) => {
    const result = grid.get(position + "/" + style);
    if (!result) throw Error("Incomplete rendering grid");
    return result;
  };
  const positions = ["alone", "early", "late"];
  const styles = ["plain", "block", "target"];
  const byStyle = positions.some((p) => new Set(styles.map((s) => at(p, s))).size > 1);
  const byPosition = styles.some((s) => new Set(positions.map((p) => at(p, s))).size > 1);
  const states = Array.from(grid.values());
  if (states.length !== 9) throw Error("Unexpected rendering count");
  return {
    whole: states.filter((s) => s === "whole").length,
    covered: states.filter((s) => s === "covered").length,
    byStyle,
    byPosition,
  };
};

const transitions = (pairs: Pair[]) => {
  const values = pairs.map(({ left, right }) => ({ a: summary(left), b: summary(right) }));
  const counts = (side: "a" | "b", prefix: string) => {
    const selected = values.map((pair) => pair[side]);
    return {
      [prefix + "AlwaysWhole"]: selected.filter((s) => s.whole === 9).length,
      [prefix + "SometimesWhole"]: selected.filter((s) => s.whole > 0 && s.whole < 9).length,
      [prefix + "Covered"]: selected.filter((s) => s.covered === 9).length,
      [prefix + "Style"]: selected.filter((s) => s.byStyle).length,
      [prefix + "Position"]: selected.filter((s) => s.byPosition).length,
    };
  };
  return {
    total: pairs.length,
    ...counts("a", "before"),
    ...counts("b", "after"),
    bothAlwaysWhole: values.filter(({ a, b }) => a.whole === 9 && b.whole === 9).length,
    coveredToAlwaysWhole: values.filter(({ a, b }) => a.covered === 9 && b.whole === 9).length,
    alwaysWholeToCovered: values.filter(({ a, b }) => a.whole === 9 && b.covered === 9).length,
    coveredToAnyWhole: values.filter(({ a, b }) => a.covered === 9 && b.whole > 0).length,
    anyWholeToCovered: values.filter(({ a, b }) => a.whole > 0 && b.covered === 9).length,
  };
};

export const stability = (rows: Case[], a: Pass, b: Pass) => {
  if (desktopReport(rows, a, b).delta.validPairs !== rows.length)
    throw Error("Incomplete comparison");
  return ["mention", "value"].flatMap((unit) => {
    const pairs = grids(rows, a, b, unit === "value");
    return ["person", "org"].map((type) => ({
      from: a.model,
      to: b.model,
      unit,
      type,
      ...transitions(pairs.filter((p) => p.type === type)),
    }));
  });
};

if (import.meta.main) {
  const files = process.argv.slice(2);
  if (!files.length || files.length % 2) throw Error("Expected paired transfer files");
  const rows = desktopCases("independent");
  let header = true;
  for (let i = 0; i < files.length; i += 2) {
    const a = readDesktopPass(files[i]!);
    const b = readDesktopPass(files[i + 1]!);
    for (const result of stability(rows, a, b)) {
      if (header) console.log(Object.keys(result).join(","));
      header = false;
      console.log(Object.values(result).join(","));
    }
  }
}
