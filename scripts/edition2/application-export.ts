import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { digest } from "../climb/score.ts";
import { sources } from "../climb/identity.ts";
import { inputs, studyIdentity, type Final } from "./application.ts";
import type { ApplicationReport } from "./application-collect.ts";
import { roles, views, type Row } from "./panel/input.ts";
import { state, delta } from "./panel/score.ts";

type RecordRow = Omit<Final, "text">;
const locations = inputs();
const base = "docs/evaluation/v2/";
const archive = (file: string) =>
  JSON.parse(gunzipSync(readFileSync(base + file + ".json.gz")).toString());
const { report, checksum }: { report: ApplicationReport; checksum: string } =
  archive("application");
assert.equal(digest(report), checksum);
const original = archive("ryzen");
assert.equal(report.observations, original.observations);
assert.deepEqual(report.host, original.meta.host);
assert.equal(report.kernel, original.meta.kernel);
assert.equal(report.load, "shared");
assert.equal(report.identity.source, original.meta.source);
assert.equal(report.identity.panel, original.meta.harness);
assert.equal(
  report.identity.app,
  "aa1843e2cb9f6bffb9ccb39577c8ee461b6e56bebb2cc2991a2667547a9dc40a",
);
assert.equal(
  report.identity.runner,
  "c4a19f4b9f4ab3f3bc7a64a461e1976f824ea965559d16541941109eca6a224d",
);
if (process.argv[2] === "--write") assert.deepEqual(report.identity, studyIdentity());
assert.deepEqual(
  report.tracks.map((t) => t.model),
  ["gliner", "nym", "demo"],
);
if (process.argv[2] === "--write")
  assert.equal(report.ui.source, sources(["e2e/edition2-ui.ts", "e2e/edition2-host.ts"]));
assert.deepEqual(report.ui.models, ["gliner", "demo"]);
assert.deepEqual(report.ui.passed, [
  "text",
  "table",
  "restore",
  "redact",
  "clear",
  "fallback",
  "review",
  "invalidate",
]);

const annotated = (row: Row, record: RecordRow) => {
  const marks = row.marks.filter((m) => m.role !== "tech");
  assert.equal(record.targets.length, marks.length);
  assert(record.damaged >= 0 && record.damaged <= row.marks.length - marks.length);
  assert(record.inconsistent <= record.eligible && record.eligible <= record.repeats);
  return marks.map((mark, i) => {
    const { after, literal } = record.targets[i]!;
    assert.match(after, /^[01]+$/);
    assert.equal(
      after.length,
      row.input.slice(mark.start, mark.end).match(/[\p{L}\p{N}]/gu)!.length,
    );
    return { role: mark.role, ambiguous: mark.ambiguous, after, literal, level: state(after) };
  });
};
const counts = (records: RecordRow[], rows: Row[]) => {
  assert.equal(records.length, rows.length);
  const documents = rows.map((row, i) => annotated(row, records[i]!));
  const targets = documents.flat().filter((t) => !t.ambiguous);
  const ambiguous = documents.flat().filter((t) => t.ambiguous);
  const positives = records.filter((_, i) => i % 2 === 0);
  const controls = records.filter((_, i) => i % 2 === 1);
  const sum = (field: "extra" | "damaged" | "repeats" | "eligible" | "inconsistent") =>
    positives.reduce((n, r) => n + r[field], 0);
  const levels = (marks: typeof targets) =>
    [0, 1, 2].map((level) => marks.filter((t) => t.level === level).length);
  assert.equal(targets.length, 139);
  assert.equal(ambiguous.length, 10);
  return {
    targets,
    totals: [
      positives.length,
      controls.length,
      ...levels(targets),
      targets.reduce((n, t) => n + t.after.replaceAll("1", "").length, 0),
      targets.filter((t) => t.literal).length,
      documents.filter((doc) => doc.some((t) => !t.ambiguous && t.level !== 2)).length,
      controls.filter((r) => r.changed).length,
      sum("damaged"),
      controls.reduce((n, r) => n + r.damaged, 0),
      sum("extra"),
      sum("repeats"),
      sum("eligible"),
      sum("inconsistent"),
      records.filter((r) => r.styleChanged).length,
      ...levels(ambiguous),
      ...roles.flatMap((role) => levels(targets.filter((t) => t.role === role))),
    ],
  };
};

const totals: (string | number)[][] = [
  [
    "model",
    "view",
    "positive",
    "clean",
    "whole",
    "partial",
    "full",
    "exposed",
    "literal",
    "unsafe",
    "alarms",
    "damaged",
    "controlDamaged",
    "extra",
    "groups",
    "eligible",
    "inconsistent",
    "styleChanges",
    "ambWhole",
    "ambPartial",
    "ambFull",
    ...roles.flatMap((r) => [r + "Whole", r + "Partial", r + "Full"]),
  ],
];
const changes: (string | number)[][] = [
  [
    "model",
    "view",
    "reference",
    "gained",
    "lost",
    "newWhole",
    "recovered",
    "newAlarms",
    "clearedAlarms",
  ],
];
const adapters: (string | number)[][] = [
  [
    "model",
    "view",
    "adapter",
    "pairs",
    "changedPositives",
    "changedControls",
    "positiveMasksChanged",
    "gained",
    "lost",
  ],
];
// Follow the same annotated mention and control across renderings, once per group.
const stability: (string | number)[][] = [
  [
    "model",
    "views",
    "mentions",
    "everWhole",
    "alwaysWhole",
    "alwaysFull",
    "anyExposureDocs",
    "everAlarm",
    "alwaysAlarm",
  ],
];
const across = (track: ApplicationReport["tracks"][number], includeColor: boolean) => {
  const layouts = track.panel.filter(
    (p) => includeColor || (p.view !== "block" && p.view !== "target"),
  );
  const documents = layouts.map((p) => {
    const rows = locations.panel.find((group) => group.view === p.view)!.rows;
    return p.rows.map((r, i) => annotated(rows[i]!, r).filter((t) => !t.ambiguous));
  });
  const marks = documents.map((rows) => rows.flat());
  const states = marks[0]!.map((_, i) => marks.map((view) => view[i]!.level));
  const affected = documents[0]!.filter((_, i) =>
    documents.some((view) => view[i]!.some((m) => m.level !== 2)),
  );
  const controls = layouts[0]!.rows.flatMap((_, i) =>
    i % 2 === 1 ? [layouts.map((view) => view.rows[i]!.changed)] : [],
  );
  assert.equal(controls.length, 96);
  stability.push([
    track.model,
    includeColor ? "all" : "unstyled",
    states.length,
    states.filter((v) => v.includes(0)).length,
    states.filter((v) => v.every((n) => n === 0)).length,
    states.filter((v) => v.every((n) => n === 2)).length,
    affected.length,
    controls.filter((v) => v.some(Boolean)).length,
    controls.filter((v) => v.every(Boolean)).length,
  ]);
};
for (const track of report.tracks) {
  const { edits, behavior, model } = track;
  assert.equal(edits.corpus, digest(locations.edits));
  assert.equal(edits.count, locations.edits.length);
  assert.equal(edits.differences.length === 0, edits.cached === edits.reset);
  assert.equal(typeof behavior.stale, "boolean");
  assert.deepEqual(
    track.panel.map((p) => p.view),
    views,
  );
  across(track, false);
  across(track, true);
  for (const [i, p] of track.panel.entries()) {
    const { rows, view } = locations.panel[i]!;
    assert.deepEqual(p.environment, track.panel[0]!.environment);
    assert.equal(p.version, track.panel[0]!.version);
    const { targets, totals: values } = counts(p.rows, rows);
    totals.push([model, view, ...values]);
    for (const a of p.adapters)
      adapters.push([
        model,
        view,
        a.track,
        a.compared,
        a.positive,
        a.clean,
        a.maskChanges,
        a.gained,
        a.lost,
      ]);
    const references = [];
    if (i > 0)
      references.push({ name: "plain", entry: track.panel[0]!, rows: locations.panel[0]!.rows });
    if (model !== "gliner")
      references.push({ name: "gliner", entry: report.tracks[0]!.panel[i]!, rows });
    for (const ref of references) {
      const before = counts(ref.entry.rows, ref.rows).targets;
      const bits = (all: typeof targets) => all.map((t) => t.after).join("");
      const { gained, lost } = delta(bits(before), bits(targets));
      const newWhole = targets.filter((t, j) => t.level === 0 && before[j]!.level !== 0).length;
      const recovered = targets.filter((t, j) => t.level !== 0 && before[j]!.level === 0).length;
      const alarms = (changed: boolean) =>
        p.rows.filter(
          (r, j) => j % 2 === 1 && changed === r.changed && changed !== ref.entry.rows[j]!.changed,
        ).length;
      changes.push([
        model,
        view,
        ref.name,
        gained,
        lost,
        newWhole,
        recovered,
        alarms(true),
        alarms(false),
      ]);
    }
  }
}
for (const [file, rows] of Object.entries({
  application: totals,
  "application-pairs": changes,
  "application-adapters": adapters,
  "application-stability": stability,
})) {
  assert(rows.every((r) => r.length === rows[0]!.length));
  const csv = rows.map((r) => r.join(",")).join("\n") + "\n";
  const path = base + file + ".csv";
  if (process.argv[2] === "--write") writeFileSync(path, csv);
  else assert.equal(readFileSync(path, "utf8"), csv);
}
console.log("Verified", checksum);
