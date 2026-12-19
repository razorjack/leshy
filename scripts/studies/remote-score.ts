import { predict, type Prediction } from "../climb/evaluate.ts";
import { digest } from "../climb/score.ts";
import { coverageDelta, type ControlledCase } from "./coverage-delta.ts";
import type { PrecisionCase } from "./precision.ts";
import { remoteCases } from "./remote-cases.ts";
import { observe, replayRuntime } from "./semantic-replay.ts";

const totals = () => ({
  documents: 0,
  eligibleDocuments: 0,
  crossingDocuments: 0,
  deletions: 0,
  changed: 0,
  lost: 0,
  gained: 0,
  newUnsafe: 0,
  resolvedUnsafe: 0,
  lossDocuments: 0,
  lossFamilies: 0,
  fromFull: 0,
  toWhole: 0,
  restoredControl: 0,
});

type Counts = ReturnType<typeof totals>;
type Result = Awaited<ReturnType<typeof observe>>;

export const testDeletion = async (
  row: ControlledCase,
  entries: Prediction[],
  index: number,
  before: Result,
) => {
  const keep = entries.slice();
  const [removed] = keep.splice(index, 1);
  const after = await observe(row, keep);
  const delta = coverageDelta(row, before.spans, after.spans);
  const loss = delta.lost > 0;
  if (loss) {
    keep.splice(index, 0, removed!);
    const restored = await observe(row, keep);
    if (restored.output !== before.output) throw new Error("Unstable replay " + row.id);
  }
  return { after, delta, loss };
};

const record = (
  group: Counts,
  row: PrecisionCase,
  before: Result,
  trial: Awaited<ReturnType<typeof testDeletion>>,
) => {
  const { after, delta } = trial;
  group.deletions++;
  if (before.output !== after.output) group.changed++;
  if (!before.unsafe && after.unsafe) group.newUnsafe++;
  if (before.unsafe && !after.unsafe) group.resolvedUnsafe++;
  if (delta.gained) group.gained++;
  if (!trial.loss) return;
  group.lost++;
  const mark = row.gold[0]!;
  const size = mark.end - mark.start;
  const prior = coverageDelta(row, [], before.spans).gained;
  if (prior === size) {
    group.fromFull++;
    if (delta.lost === size) group.toWhole++;
  }
  const control = row.controls[0]!;
  const technical = { ...row, gold: [{ ...control, type: "other" }] };
  if (coverageDelta(technical, before.spans, after.spans).lost) group.restoredControl++;
};

export const remoteStudy = async (
  rows: PrecisionCase[],
  infer: (input: string, index: number) => Promise<Prediction[] | null>,
) => {
  const groups: Record<string, Counts> = {};
  const families = new Map<string, Set<string>>();
  const predictions: string[] = [],
    outputs: string[] = [];
  const losses: { id: string; index: number }[] = [];
  for (const [number, row] of rows.entries()) {
    const [label, , , relation] = row.id.split("/");
    const control = row.controls[0]!;
    if (!relation || !label || row.gold.length !== 1 || row.controls.length !== 1)
      throw new Error("Invalid case " + row.id);
    const group = (groups[relation] ??= totals());
    group.documents++;
    const entries = await infer(row.input, number);
    if (!entries) throw new Error("Missing inference");
    predictions.push(digest(entries));
    // Exclude the entire document if any model prediction connects the
    // control to outside text. All remaining deletions are on a different line.
    const inside = (p: Prediction) => p.start >= control.start && p.end <= control.end;
    const touches = (p: Prediction) => p.start < control.end && p.end > control.start;
    if (entries.some((p) => touches(p) && !inside(p))) {
      group.crossingDocuments++;
      continue;
    }
    if (!entries.some(inside)) continue;
    group.eligibleDocuments++;
    const before = await observe(row, entries);
    outputs.push(before.output);
    const prior = group.lost;
    for (const [index, entry] of entries.entries()) {
      if (!inside(entry)) continue;
      const trial = await testDeletion(row, entries, index, before);
      record(group, row, before, trial);
      outputs.push(trial.after.output);
      if (trial.loss) losses.push({ id: row.id, index });
    }
    if (group.lost === prior) continue;
    group.lossDocuments++;
    const set = families.get(relation) ?? new Set<string>();
    families.set(relation, set.add(label));
    group.lossFamilies = set.size;
  }
  return {
    corpus: digest(rows),
    predictions: digest(predictions),
    outputs: digest(outputs),
    groups,
    losses,
  };
};

if (import.meta.main) {
  const [backend] = process.argv.slice(2);
  if (!backend) throw new Error("Expected a backend");
  const { infer, release } = await replayRuntime(backend);
  try {
    const { losses, ...study } = await remoteStudy(remoteCases(), (input) => predict(input, infer));
    console.log(JSON.stringify({ backend, ...study, witnesses: digest(losses) }, null, 2));
  } finally {
    await release?.();
  }
}
