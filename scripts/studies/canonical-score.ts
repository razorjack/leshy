import type { Prediction } from "../climb/evaluate.ts";
import { digest } from "../climb/score.ts";
import type { ControlledCase } from "./coverage-delta.ts";

const totals = () => ({
  pairs: 0,
  differentPredictions: 0,
  failedNFC: 0,
  failedNFD: 0,
  onlyNFC: 0,
  onlyNFD: 0,
  differentOutcomeSamePredictions: 0,
});

// Compare predicted ranges in the same coordinate system. Offsets in
// the original strings can differ by one for every preceding accent.
const observation = (row: ControlledCase, entries: Prediction[], failed: boolean) => {
  const offset = (index: number) => row.input.slice(0, index).normalize("NFD").length;
  const predictions = entries.map(({ start, end, type, detector, score }) => [
    offset(start),
    offset(end),
    type,
    detector,
    score,
  ]);
  return { id: row.id, text: row.input.normalize("NFD"), predictions: digest(predictions), failed };
};

export const canonicalReport = () => {
  let previous: ReturnType<typeof observation> | undefined;
  const groups = { sensitive: totals(), controls: totals() };
  const record = (row: ControlledCase, entries: Prediction[], failed: boolean) => {
    const current = observation(row, entries, failed);
    if (!previous && row.id.endsWith("/NFC")) {
      previous = current;
      return;
    }
    if (!previous || previous.id.slice(0, -1) + "D" !== row.id || previous.text !== current.text)
      throw new Error("Unpaired spelling " + row.id);
    const group = row.gold.length ? groups.sensitive : groups.controls;
    group.pairs++;
    if (previous.failed) group.failedNFC++;
    if (failed) group.failedNFD++;
    if (previous.failed && !failed) group.onlyNFC++;
    if (failed && !previous.failed) group.onlyNFD++;
    if (previous.predictions !== current.predictions) group.differentPredictions++;
    else if (previous.failed !== failed) group.differentOutcomeSamePredictions++;
    previous = undefined;
  };
  const summary = () => {
    if (previous) throw new Error("Incomplete spelling pair");
    return groups;
  };
  return { record, summary };
};
