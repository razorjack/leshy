import { strict as assert } from "node:assert";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { digest } from "../climb/score.ts";
import { sources } from "../climb/identity.ts";
import type { aggregate } from "./panel/aggregate.ts";
import { readPanel, views } from "./panel/input.ts";
import { adapters } from "../worker/plan.ts";

type Report = ReturnType<typeof aggregate>;
type Summary = Report["summaries"][number];
type Counts = Summary["all"]["clear"];
const sum = (values: number[]) => values.reduce((n, x) => n + x, 0);
const levels = (marks: Counts) => {
  const raw = [0, 0, 0],
    final = [0, 0, 0];
  assert.equal(marks.matrix.length, 9);
  for (const [index, count] of marks.matrix.entries()) {
    assert(Number.isSafeInteger(count) && count >= 0);
    raw[Math.floor(index / 3)]! += count;
    final[index % 3]! += count;
  }
  assert(marks.literal <= sum(raw) && marks.exposed <= marks.letters);
  return [
    sum(raw),
    ...raw,
    ...final,
    marks.letters,
    marks.exposed,
    marks.gained,
    marks.lost,
    marks.literal,
  ];
};
const reconcile = (expected: Counts, groups: Counts[]) => {
  assert.deepEqual(
    expected.matrix,
    expected.matrix.map((_, i) => sum(groups.map((g) => g.matrix[i]!))),
  );
  for (const key of ["letters", "exposed", "gained", "lost", "literal"] as const)
    assert.equal(expected[key], sum(groups.map((g) => g[key])));
};
const check = (row: Summary, clearCount: number, ambiguous: number) => {
  const { all, common, slices } = row;
  assert.equal(all.scheduled, 96);
  assert.equal(sum(all.clear.matrix) + all.positiveFailures.omitted, clearCount);
  assert(sum(all.ambiguous.matrix) <= ambiguous);
  if (all.positive === 96) assert.equal(sum(all.ambiguous.matrix), ambiguous);
  assert.equal(common.scheduled, common.positive);
  assert.equal(common.scheduled, common.clean);
  assert(common.scheduled <= Math.min(all.positive, all.clean));
  for (const group of [all, common]) {
    const { positiveFailures: p, cleanFailures: c } = group;
    assert.equal(group.positive + p.alignment + p.length, group.scheduled);
    assert.equal(group.clean + c.alignment + c.length, group.scheduled);
    assert(group.alarms <= group.clean && group.unsafe <= group.positive);
    assert(group.inconsistent <= group.eligible && group.eligible <= group.repeats);
    const whole = levels(group.clear)[4]!;
    assert.deepEqual(group.wholeBounds, [whole, whole + p.omitted]);
  }
  for (const groups of [slices.family, slices.locale]) {
    const items = Object.values(groups);
    for (const key of ["positive", "clean", "alarms", "unsafe"] as const)
      assert.equal(sum(items.map((item) => item[key])), all[key]);
    reconcile(
      all.clear,
      items.map((g) => g.clear),
    );
  }
  reconcile(all.clear, Object.values(slices.role));
};
const emit = (name: string, rows: (string | number)[][]) => {
  const head = rows[0]!;
  for (const row of rows) {
    assert.equal(row.length, head.length);
    assert(
      row.every((cell) =>
        typeof cell === "number"
          ? Number.isFinite(cell)
          : typeof cell === "string" && !/[,\r\n]/u.test(cell),
      ),
    );
  }
  const bytes = rows.map((row) => row.join(",") + "\n").join("");
  if (process.argv[2] === "--check")
    assert.equal(readFileSync("docs/evaluation/v2/" + name, "utf8"), bytes, name);
  else {
    mkdirSync(".benchmark/edition2/exports", { recursive: true });
    writeFileSync(".benchmark/edition2/exports/" + name, bytes);
  }
};
const metricNames = [
  "mentions",
  "rawWhole",
  "rawPartial",
  "rawFull",
  "whole",
  "partial",
  "full",
  "letters",
  "exposed",
  "gained",
  "lost",
  "literal",
];
const table = (summaries: Summary[]) => {
  const main: (string | number)[][] = [
    [
      "track",
      "view",
      "support",
      "scheduledPairs",
      "positives",
      "controls",
      ...metricNames,
      "wholeLower",
      "wholeUpper",
      "unsafe",
      "rawAlarms",
      "alarms",
      "technical",
      "damaged",
      "damagedDocs",
      "controlTechnical",
      "controlDamaged",
      "extra",
      "groups",
      "eligible",
      "inconsistent",
    ],
  ];
  const slices: (string | number)[][] = [
    [
      "track",
      "view",
      "group",
      "value",
      ...metricNames,
      "ww",
      "wp",
      "wf",
      "pw",
      "pp",
      "pf",
      "fw",
      "fp",
      "ff",
    ],
  ];
  const coverage: (string | number)[][] = [
    [
      "track",
      "view",
      "group",
      "value",
      "positives",
      "controls",
      "positiveAlignment",
      "positiveLength",
      "controlAlignment",
      "controlLength",
      "omittedMentions",
      "unsafe",
      "alarms",
    ],
  ];
  for (const row of summaries) {
    const id = [row.track, row.view];
    for (const key of ["all", "common"] as const) {
      const r = row[key];
      main.push([
        ...id,
        key,
        r.scheduled,
        r.positive,
        r.clean,
        ...levels(r.clear),
        ...r.wholeBounds,
        r.unsafe,
        r.rawAlarms,
        r.alarms,
        r.mixedTechnical.marked,
        r.mixedTechnical.damaged,
        r.mixedTechnical.docs,
        r.cleanTechnical.marked,
        r.cleanTechnical.damaged,
        r.extra,
        r.repeats,
        r.eligible,
        r.inconsistent,
      ]);
    }
    const add = (group: string, value: string, m: Counts) =>
      slices.push([...id, group, value, ...levels(m), ...m.matrix]);
    add("all", "clear", row.all.clear);
    add("all", "ambiguous", row.all.ambiguous);
    add("common", "clear", row.common.clear);
    for (const [role, m] of Object.entries(row.slices.role)) add("role", role, m);
    for (const group of ["family", "locale"] as const)
      for (const [value, g] of Object.entries(row.slices[group])) {
        add(group, value, g.clear);
        const { positiveFailures: p, cleanFailures: c } = g;
        coverage.push([
          ...id,
          group,
          value,
          g.positive,
          g.clean,
          p.alignment,
          p.length,
          c.alignment,
          c.length,
          p.omitted,
          g.unsafe,
          g.alarms,
        ]);
      }
  }
  emit("scores.csv", main);
  emit("transitions.csv", slices);
  emit("support.csv", coverage);
};
const contrasts = (report: Report) => {
  const rows: (string | number)[][] = [
    [
      "track",
      "view",
      "reference",
      "pairs",
      "helped",
      "harmed",
      "mixed",
      "unchanged",
      "gained",
      "lost",
      "changedPositiveText",
      "metric",
      "mean",
      "lower",
      "upper",
      "omitAuthorMin",
      "omitAuthorMax",
      "omitFamilyMin",
      "omitFamilyMax",
    ],
  ];
  const primary = {
    ...report.main,
    track: "nym-small",
    view: "plain",
    reference: "gliner-x-small",
  };
  for (const item of [primary, ...report.contrasts]) {
    const {
      track,
      view,
      reference,
      pairs,
      helped,
      harmed,
      mixed,
      unchanged,
      gained,
      lost,
      estimates: e,
    } = item;
    assert.equal(pairs, helped + harmed + mixed + unchanged);
    assert.equal(Boolean(e), pairs > 0);
    for (const index of [0, 1] as const) {
      const values = [
        e?.mean[index],
        ...(e?.interval[index] ?? []),
        ...(e?.omitAuthor?.[index] ?? ["", ""]),
        ...(e?.omitFamily?.[index] ?? ["", ""]),
      ];
      rows.push([
        track,
        view,
        reference,
        pairs,
        helped,
        harmed,
        mixed,
        unchanged,
        gained,
        lost,
        "textChanges" in item && typeof item.textChanges === "number" ? item.textChanges : "",
        index ? "control" : "miss",
        ...(e ? values.map((value) => value ?? "") : Array<string>(7).fill("")),
      ]);
    }
  }
  emit("contrasts.csv", rows);
};

const envelope = JSON.parse(
  gunzipSync(readFileSync("docs/evaluation/v2/ryzen.json.gz")).toString(),
);
const { meta, checksum } = envelope;
const report: Report = envelope.report;
const { manifest } = readPanel();
assert.deepEqual(
  manifest,
  JSON.parse(readFileSync("scripts/edition2/panel/manifest.json", "utf8")),
);
assert.equal(meta.manifest, digest(manifest));
assert.equal(meta.harness, sources(["scripts/edition2/panel", "scripts/edition2/runtime.ts"]));
assert.equal(meta.source, "265dafecb16fd82dacd075773fc442d2d88dedeb067d351361b1ea87982b78ad");
assert.equal(meta.weights, digest(readFileSync("docs/evaluation/v1/models.sha256", "utf8")));
assert.equal(meta.host.cpu, "AMD Ryzen 9 5950X 16-Core Processor");
assert.equal(meta.host.node, "v24.18.0");
assert.equal(meta.host.ort, "1.27.0");
assert.equal(meta.webVersion, "1.27.0");
assert.equal(meta.load, "shared");
assert.equal(envelope.tasks, 36);
assert.equal(digest(report), checksum);
const tracks = [
  ...adapters,
  "wasm-gliner-x-small",
  "wasm-gliner-multi-pii",
  "wasm-baltic",
  "wasm-multilang",
];
for (const view of views) {
  const group = report.summaries.filter((row) => row.view === view);
  const supported = tracks.filter(
    (name) => (view !== "early" && view !== "late") || name === "rules" || name.includes("gliner"),
  );
  assert.deepEqual(group.map((r) => r.track).sort(), supported.sort());
  assert.equal(new Set(group.map((r) => r.common.scheduled)).size, 1);
  assert.equal(new Set(group.map((r) => sum(r.common.clear.matrix))).size, 1);
  for (const row of group) check(row, 139, 10);
}
assert.equal(report.summaries.length, 58);
assert.equal(report.contrasts.length, 58);
table(report.summaries);
contrasts(report);
console.log("Verified", checksum);
