import { compare } from "./contrast.ts";
import { roles, views, type Incident, type View } from "./input.ts";
import { clear, complete, delta, state, type Pair, type Score } from "./score.ts";

type Target = Score["targets"][number];
const mentions = (targets: Target[]) => {
  const matrix = Array<number>(9).fill(0);
  let gained = 0,
    lost = 0,
    literal = 0,
    letters = 0,
    exposed = 0;
  for (const mark of targets) {
    const index = 3 * state(mark.before) + state(mark.after);
    matrix[index] = matrix[index]! + 1;
    const change = delta(mark.before, mark.after);
    gained += change.gained;
    lost += change.lost;
    literal += Number(mark.literal);
    letters += mark.after.length;
    exposed += mark.after.replaceAll("1", "").length;
  }
  return { matrix, gained, lost, literal, letters, exposed };
};

const accepted = (pairs: Pair[], side: keyof Pair) =>
  pairs.flatMap((pair) => {
    const row = pair[side];
    return "failure" in row ? [] : [row];
  });
const failures = (pairs: Pair[], side: keyof Pair) => {
  let length = 0,
    alignment = 0,
    omitted = 0;
  for (const pair of pairs) {
    const result = pair[side];
    if (!("failure" in result)) continue;
    if (result.failure === "length") length++;
    else alignment++;
    omitted += result.omitted;
  }
  return { length, alignment, omitted };
};
const technical = (rows: Score[]) => ({
  marked: rows.reduce((n, r) => n + r.technical, 0),
  damaged: rows.reduce((n, r) => n + r.damaged, 0),
  docs: rows.filter((r) => r.damaged > 0).length,
});
const totals = (pairs: Pair[]) => {
  const positives = accepted(pairs, "positive"),
    controls = accepted(pairs, "clean");
  const targets = positives.flatMap(clear);
  const missing = failures(pairs, "positive");
  const whole = targets.filter((t) => state(t.after) === 0).length;
  return {
    scheduled: pairs.length,
    positive: positives.length,
    clean: controls.length,
    positiveFailures: missing,
    cleanFailures: failures(pairs, "clean"),
    wholeBounds: [whole, whole + missing.omitted],
    rawAlarms: controls.filter((r) => r.rawChange).length,
    alarms: controls.filter((r) => r.changed).length,
    unsafe: positives.filter((r) => clear(r).some((t) => t.after.includes("0"))).length,
    clear: mentions(targets),
    ambiguous: mentions(positives.flatMap((r) => r.targets.filter((t) => t.ambiguous))),
    mixedTechnical: technical(positives),
    cleanTechnical: technical(controls),
    extra: positives.reduce((n, r) => n + r.extra, 0),
    repeats: positives.reduce((n, r) => n + r.repeats, 0),
    eligible: positives.reduce((n, r) => n + r.eligible, 0),
    inconsistent: positives.reduce((n, r) => n + r.inconsistent, 0),
  };
};
const split = (cases: Incident[], pairs: Pair[]) => {
  const targets = accepted(pairs, "positive").flatMap(clear);
  const byGroup = (field: "locale" | "family") =>
    Object.fromEntries(
      [...new Set(cases.map((i) => i[field]))].map((value) => {
        const group = totals(pairs.filter((_, index) => cases[index]![field] === value));
        const { positive, clean, positiveFailures, cleanFailures, clear, unsafe, alarms } = group;
        return [value, { positive, clean, positiveFailures, cleanFailures, clear, unsafe, alarms }];
      }),
    );
  return {
    locale: byGroup("locale"),
    family: byGroup("family"),
    role: Object.fromEntries(
      roles.map((role) => [role, mentions(targets.filter((t) => t.role === role))]),
    ),
  };
};

export type Runs = Record<string, Partial<Record<View, Pair[]>>>;
export const aggregate = (cases: Incident[], runs: Runs) => {
  const summaries = [],
    contrasts = [];
  for (const view of views) {
    const tracks = Object.keys(runs).filter((k) => runs[k]![view]);
    const common = cases.map((_, i) => tracks.every((k) => complete(runs[k]![view]![i]!)));
    for (const track of tracks) {
      const pairs = runs[track]![view]!;
      const joint = pairs.filter((_, i) => common[i]);
      summaries.push({
        track,
        view,
        all: totals(pairs),
        common: totals(joint),
        slices: split(cases, pairs),
      });
      if (view !== "plain")
        contrasts.push({
          track,
          view,
          reference: "plain",
          ...compare(cases, runs[track]!.plain!, pairs),
        });
      if (track.startsWith("wasm-")) {
        const native = runs[track.slice(5)]![view]!;
        const textChanges = pairs.filter((p, i) => {
          const ref = native[i]!;
          return complete(ref) && complete(p) && ref.positive.text !== p.positive.text;
        }).length;
        contrasts.push({
          track,
          view,
          reference: "native",
          textChanges,
          ...compare(cases, native, pairs),
        });
      }
    }
  }
  const main = compare(cases, runs["gliner-x-small"]!.plain!, runs["nym-small"]!.plain!);
  return { summaries, contrasts, main };
};
