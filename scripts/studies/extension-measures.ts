import { sgrPattern } from "../../src/core/detect/terminalStyle.ts";
import { styles, unstyled } from "../../src/core/detect/terminal.ts";
import type { ScrubResult, Span } from "../../src/core/types.ts";
import type { Case } from "../climb/data.ts";
import { coverageDelta } from "./coverage-delta.ts";
import { compareMappings } from "./line-mappings.ts";
import { desktopOutcome } from "./desktop-choice.ts";
import { digest } from "../climb/score.ts";

type Mark = Case["gold"][number];

// Score identifying letters and numbers on source offsets, omitting
// numbers in SGR control sequences inside a marked display name.
export const reading = (input: string, mark: Mark, result: ScrubResult) => {
  const spans = result.replacements.filter(
    (s) => s.sourceStart < mark.end && s.sourceEnd > mark.start,
  );
  const value = unstyled(input.slice(mark.start, mark.end));
  const visible = (start: number, end: number) => unstyled(input.slice(start, end)).length;
  const count = (s: string) => s.match(/[\p{L}\p{N}]/gu)?.length ?? 0;
  const mask = input
    .slice(mark.start, mark.end)
    .replace(new RegExp("\x1b" + sgrPattern, "g"), (seq) => " ".repeat(seq.length));
  const covered = spans.reduce(
    (sum, s) =>
      sum + count(mask.slice(Math.max(0, s.sourceStart - mark.start), s.sourceEnd - mark.start)),
    0,
  );
  const exact = spans.find((s) => s.sourceStart === mark.start && s.sourceEnd === mark.end);
  return {
    value,
    whole: covered === 0,
    partial: covered > 0 && covered < count(value),
    literal: unstyled(result.output).includes(value),
    fake: exact ? unstyled(exact.fake) : undefined,
    signature: digest(
      spans.map((s) => [
        visible(mark.start, Math.max(mark.start, s.sourceStart)),
        visible(mark.start, Math.min(mark.end, s.sourceEnd)),
        s.type,
        unstyled(s.fake),
      ]),
    ),
  };
};
export const observe = (row: Case, result: ScrubResult) => {
  const readings = row.gold.map((m) => reading(row.input, m, result));
  const desktop = desktopOutcome(row, result);
  const repeats = readings.some((r, i) =>
    readings.slice(0, i).some((h) => h.value === r.value && h.signature !== r.signature),
  );
  const conflicts = readings.some(
    (r, i) =>
      r.fake !== undefined &&
      readings
        .slice(0, i)
        .some((h) => h.value === r.value && h.fake !== undefined && h.fake !== r.fake),
  );
  return { result, readings, desktop, repeats, conflicts };
};
type Audit = ReturnType<typeof observe>;
export const editConflict = (block: Audit, edit: Audit) =>
  block.readings.some((r, i) => edit.readings[i]?.signature !== r.signature);
export const compare = (row: Case, a: Audit, b: Audit, previous?: [Audit, Audit]) => {
  const delta = coverageDelta(row, a.result.replacements, b.result.replacements);
  const mapping = compareMappings(a.result.replacements, b.result.replacements);
  const invalid = (v: Audit) => !!(v.desktop.errors || v.desktop.nested || v.desktop.violations);
  const pairs = b.readings.map((now, i) => ({ now, old: a.readings[i]! }));
  const edit = previous !== undefined;
  const beforeEdit = edit && editConflict(previous[0], a),
    afterEdit = edit && editConflict(previous[1], b);
  return {
    docs: 1,
    clean: +!row.gold.length,
    marks: row.gold.length,
    changed: +(a.result.output !== b.result.output),
    expanded: mapping.expanded,
    fixed: mapping.sameRange,
    churn: mapping.sameRangeChanged,
    whole: a.readings.filter((r) => r.whole).length,
    partial: a.readings.filter((r) => r.partial).length,
    repaired: pairs.filter(({ old, now }) => old.partial && !now.partial && !now.whole).length,
    newWhole: pairs.filter(({ old, now }) => !old.whole && now.whole).length,
    newDesktopWhole: b.desktop.wholeIndexes.filter((i) => !a.desktop.wholeIndexes.includes(i))
      .length,
    newLiteral: pairs.filter(({ old, now }) => !old.literal && now.literal).length,
    unsafe: a.desktop.unsafeDocuments,
    afterUnsafe: b.desktop.unsafeDocuments,
    newUnsafe: +(a.desktop.unsafeDocuments < b.desktop.unsafeDocuments),
    alarms: a.desktop.falseAlarms,
    newAlarm: +(a.desktop.falseAlarms < b.desktop.falseAlarms),
    lost: delta.lost,
    gained: delta.gained,
    damaged: delta.visibleDamaged,
    damagedControls: +(!row.gold.length && delta.visibleDamaged > 0),
    invalid: +invalid(a),
    newInvalid: +(!invalid(a) && invalid(b)),
    styleFailure: +(styles(row.input) !== styles(b.result.output)),
    repeated: +(
      row.gold.length > 1 && new Set(a.readings.map((r) => r.value)).size < row.gold.length
    ),
    newRepeat: +(!a.repeats && b.repeats),
    resolvedRepeat: +(a.repeats && !b.repeats),
    newConflict: +(!a.conflicts && b.conflicts),
    changedConflict: +(mapping.expanded > 0 && b.conflicts),
    edits: +(edit && row.gold.length > 0),
    newEdit: +(!beforeEdit && afterEdit),
    resolvedEdit: +(beforeEdit && !afterEdit),
  };
};

export const inspectExpansion = async (
  row: Case,
  result: ScrubResult,
  span: Span,
  render: (input: string, spans: Span[]) => Promise<ScrubResult>,
) => {
  const mark = row.gold.find(
    (m) => m.start === span.start && m.end === span.end && m.type === "person",
  );
  const actual = result.replacements.find(
    (s) => s.sourceStart === span.start && s.sourceEnd === span.end,
  );
  const value = unstyled(span.text);
  const direct = await render(value, [
    {
      start: 0,
      end: value.length,
      type: "person",
      detector: "person",
      text: value,
      score: 1,
      source: "semantic",
    },
  ]);
  return {
    offTarget: +!mark,
    wrongFake: +(
      !actual ||
      actual.type !== "person" ||
      unstyled(actual.fake) !== direct.replacements[0]?.fake
    ),
    literal: +unstyled(result.output).includes(value),
  };
};
