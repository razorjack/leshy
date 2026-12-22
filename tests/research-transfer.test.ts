import { readFileSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";
import { panel, expand, select } from "../scripts/studies/transfer/incidents.ts";
import { project, logRecord } from "../scripts/studies/transfer/programs.ts";
import { projectRaw } from "../scripts/studies/transfer/raw.ts";
import { review } from "../scripts/studies/transfer/review.ts";
import { projection, fidelity } from "../scripts/studies/transfer/projection.ts";
import { invoiceFigure, keepFigure } from "../scripts/studies/transfer/figures.ts";
import { digest } from "../scripts/climb/score.ts";
import { intervene, mask } from "../scripts/studies/repeat-intervention.ts";
import type { Span } from "../src/core/types.ts";

const records = (name: string) => {
  const [header, ...lines] = readFileSync("docs/research/transfer/" + name + ".csv", "utf8")
    .trimEnd()
    .split("\n");
  const keys = header!.split(",");
  return lines.map((line) => {
    const values = line.split(",");
    if (keys.length !== values.length) throw Error("Invalid record in " + name);
    return Object.fromEntries(keys.map((k, i) => [k, values[i]!]));
  });
};
const witness = (r: Record<string, string>) =>
  [r.model, r.id, r.relation, r.first, r.start, r.end].join("/");
const sum = (rows: Record<string, string>[], key: string) =>
  rows.reduce((s, r) => s + Number(r[key]), 0);

it("keeps adjacent commands outside a projection and drops control-only proposals", () => {
  const { lift, drop } = projection("\x1b[32mA\x1b[K𝛀\x1b[m", "A𝛀");
  const source = { type: "person" as const, detector: "person", start: 0, end: 3, score: 0.6 };
  expect(lift(source)).toEqual({ ...source, start: 5, end: 11 });
  expect(drop({ ...source, start: 6, end: 9 })).toEqual([]);
  expect(drop({ ...source, start: 1, end: 8 })).toEqual([{ ...source, end: 1 }]);
  const example = logRecord("ok");
  expect(fidelity(example, example)).toEqual({ invalid: 0, altered: 0, damaged: 0 });
  expect(fidelity(example, example.replace("retry", "other"))).toEqual({
    invalid: 0,
    altered: 1,
    damaged: 0,
  });
  expect(fidelity(example, example.replace("false", "none"))).toEqual({
    invalid: 1,
    altered: 1,
    damaged: 0,
  });
});

it("matches each projection to its original captures and checks record fidelity separately", () => {
  const rows = records("projection");
  expect(rows).toHaveLength(2 * 2 * 192 * 3 * 4);
  const totals = records("programs");
  for (const program of ["jq", "grep"]) {
    for (const order of ["A", "B"]) {
      for (const track of ["original", "aligned", "nym"]) {
        const group = rows.filter(
          (r) => r.program === program && r.order === order && r.track === track,
        );
        const arm = (name: string) => group.filter((r) => r.arm === name);
        const hashes = (name: string) => digest(arm(name).map((r) => r.hash));
        const summary = (name: string) =>
          totals.find((r) => r.program === name && r.track === track)!;
        expect(hashes("ee")).toBe(summary(program)["digest" + order]);
        expect(hashes("pp")).toBe(summary("plain").digestA);
        for (const [a, b] of [
          ["pp", "pe"],
          ["ee", "ep"],
        ] as const) {
          expect(arm(a).map((r) => r.mask)).toEqual(arm(b).map((r) => r.mask));
        }
        expect(sum(arm("ep"), "altered")).toBe(0);
        if (track === "original") {
          const invalid = program === "jq" ? [13, 4] : [33, 34];
          expect(sum(arm("ee"), "invalid")).toBe(invalid[order === "A" ? 0 : 1]);
          expect(sum(arm("pe"), "altered")).toBe(program === "jq" ? 5 : 0);
        }
      }
    }
  }
  const cases = JSON.parse(readFileSync("docs/research/transfer/record-example.json", "utf8")) as {
    program: string;
    order: string;
    side: string;
    baseline: string;
    initial: Record<string, unknown>;
    final: Record<string, unknown>;
  }[];
  expect(cases).toHaveLength(8);
  for (const c of cases) {
    const r = rows.find(
      (r) =>
        r.id === "c17" &&
        r.program === c.program &&
        r.order === c.order &&
        r.side === c.side &&
        r.track === "original" &&
        r.arm === "pe",
    );
    expect(r?.hash).toBe(c.baseline);
    expect(c.initial[c.program === "jq" ? "bridget" : "retry"]).toBe(false);
    expect(c.final).toEqual({ level: "warn", message: c.initial.message, retry: false });
  }
});

it("separates exact Keep targets, changed fakes and uncovered characters by source offset", () => {
  const edit = (sourceStart: number, sourceEnd: number, fake = "a") => ({
    sourceStart,
    sourceEnd,
    fake,
    type: "person" as const,
  });
  const input = "One One AB-CD 𝛀";
  const before = [edit(0, 3), edit(4, 7), edit(8, 13), edit(14, 16)];
  const after = [edit(8, 10), edit(11, 13)];
  const report = review(input, before, after, "One");
  expect(report.direct).toEqual([
    { start: 0, end: 3 },
    { start: 4, end: 7 },
  ]);
  expect(report.changed).toEqual([
    { start: 8, end: 13 },
    { start: 14, end: 16 },
  ]);
  expect(report.released).toEqual([{ start: 14, end: 16 }]);
  const changed = review(input, before, [edit(8, 13, "b"), edit(14, 16)], "One");
  expect(changed.changed).toEqual([{ start: 8, end: 13 }]);
  expect(changed.released).toEqual([]);
});

it("reconciles post-Keep review counts with all technical and clean requests", () => {
  const rows = records("review");
  const keep = records("keep");
  expect(rows.map((r) => [r.index, Number(r.directLoss) + Number(r.otherLoss)])).toEqual(
    keep.map((r) => [r.index, Number(r.lost)]),
  );
  expect(rows.filter((r) => Number(r.released) > 0)).toHaveLength(11);
  expect(sum(rows, "outsideLiteral")).toBe(87);
  const all = records("review-public");
  const technical = all.filter((r) => r.side === "positive" && r.technical === "1");
  const clean = all.filter((r) => r.side === "clean");
  expect(technical).toHaveLength(sum(records("public-keep"), "trials"));
  expect(sum(technical, "otherLoss")).toBe(0);
  expect([clean.length, sum(clean, "released"), sum(clean, "strings")]).toEqual([464, 32, 12]);
  expect(all.filter((r) => Number(r.otherLoss) > 0).map((r) => r.id)).toEqual(["c22", "c22"]);
  expect(sum(all, "outsideLiteral")).toBe(0);
});

it("reconciles failed Keep actions and both range interventions with the desktop checks", () => {
  const rows = records("boundary");
  const pub = rows.filter((r) => r.name === "review-public");
  const ids = (r: { index?: string | number; start?: string | number }) => r.index + "/" + r.start;
  expect(pub.map(ids)).toEqual(records("review-public").map(ids));
  const failed = pub.filter((r) => r.kept !== "0");
  expect(failed).toHaveLength(18);
  expect(failed.every((r) => r.candidates === "0")).toBe(true);
  expect(failed.filter((r) => r.merged !== "0")).toHaveLength(17);
  expect(failed.filter((r) => r.kept === r.length)).toHaveLength(17);
  const noop = failed.filter((r) => r.unchanged === "1").map(ids);
  expect(noop).toHaveLength(16);
  const { controls } = JSON.parse(
    readFileSync("docs/research/transfer/review-controls.json", "utf8"),
  ) as {
    controls: { index: number; start: number; control: string; unchanged: boolean }[];
  };
  for (const view of ["text", "table"])
    expect(controls.filter((r) => r.control === view && r.unchanged).map(ids)).toEqual(noop);
  const collision = rows.filter((r) => r.name === "keep");
  expect(collision).toHaveLength(347);
  expect([sum(collision, "earlyLost"), sum(pub, "earlyLost")]).toEqual([87, 20]);
  expect(
    rows.every(
      (r) => r.early === "0" && r.late === "0" && r.lateLost === "0" && r.lateChanged === "0",
    ),
  ).toBe(true);
});

it("checks which spelling collisions are even possible on the public inputs", () => {
  const rows = records("opportunities");
  const designed = rows.filter((r) => r.sample === "collision");
  expect(designed).toHaveLength(384);
  for (const r of designed)
    for (const kind of ["exact", "compact", "last"])
      expect(r[kind]).toBe(r.relation === kind ? "1" : "0");
  const selected = rows.filter((r) => r.sample === "selected");
  const original = rows.filter((r) => r.sample === "original");
  const ids = (r: Record<string, string>) => [r.index, r.start];
  expect(selected.map(ids)).toEqual(
    records("review-public")
      .filter((r) => r.technical === "1" && r.side === "positive")
      .map(ids),
  );
  expect([
    selected.length,
    original.length,
    sum(selected, "other"),
    sum(original, "other"),
  ]).toEqual([103, 152, 12, 28]);
  expect(
    [...selected, ...original].every(
      (r) => !r.tokens && r.exact === "0" && r.compact === "0" && r.last === "0",
    ),
  ).toBe(true);
});

it("preserves both intended source ranges in each of the 16 incident views", () => {
  const cases = panel();
  expect(cases).toHaveLength(48);
  for (const item of cases) {
    const views = expand(item);
    expect(views).toHaveLength(16);
    for (const row of views) {
      const { input, local, remote, line } = row;
      expect(input.slice(line.start, line.end)).toBe(item[row.role].replace("@@", item.label));
      expect(input.slice(local.start, local.end)).toBe(item.label);
      const name = input.slice(remote.start, remote.end);
      expect(input.split("\n")[row.first === "local" ? 1 : 0]).toBe(
        item.reference.replace("@@", name),
      );
      expect(name).toBeTruthy();
    }
  }
});

it("selects by syntax without treating a substring of a key as an assignment", () => {
  const input = "label='Ana Zee' owner=\"Amy Lee\" order_label='Ben Ray'";
  const spans = (keys: boolean) => select(input, keys).map((s) => input.slice(s.start, s.end));
  expect(spans(false)).toEqual(["Ana Zee", "Amy Lee", "Ben Ray"]);
  expect(spans(true)).toEqual(["Ana Zee"]);
});
it("abstains for a crossing edit without blocking another eligible occurrence", async () => {
  const input = "abc def ghi";
  const span = (start: number, end: number): Span => ({
    start,
    end,
    text: input.slice(start, end),
    source: "semantic",
    detector: "person",
    type: "person",
    score: 1,
  });
  const edits = [span(0, 1), span(2, 5), span(8, 11)];
  const control = { start: 0, end: 3 };
  const trial = {
    input,
    control,
    removed: control,
    withhold: false,
    restore: false,
    excluded: 0,
    crossing: false,
    restoreRegions: [control, { start: 8, end: 11 }],
  };
  const result = await intervene(trial, async () => mask(edits, input));
  expect(result).toEqual(edits.slice(0, 2));
  expect(mask(edits, input)).toEqual(edits);
});
it("maps escaped message offsets and ignores digits inside grep commands", () => {
  const input = 'x="q"\nZoë: hey';
  const gold = { start: 6, end: 9 };
  const encoded = logRecord(input);
  const p = project(
    {
      input,
      side: "positive",
      marks: [{ ...gold, id: "name", role: "person", group: "p", ambiguous: false }],
    },
    encoded,
  );
  expect(encoded.slice(p.marks[0]!.start, p.marks[0]!.end)).toBe("Zoë");
  const colored = input.replace("Zoë:", "\x1b[1;35m\x1b[KZoë:\x1b[m\x1b[K");
  const row = projectRaw(
    { input, sensitive: [gold], gold: [gold], id: "one", clean: false, panel: "test" },
    colored,
    "1;35",
  );
  expect(row.overlap).toBe(true);
  expect(row.targets[0]!.map((m) => colored.slice(m.start, m.end)).join("")).toBe("Zoë");
});

describe("independent collision replay", () => {
  const documents = records("documents"),
    deletions = records("deletions"),
    mechanism = records("mechanism");
  const selectors = records("selectors");
  for (const [model, losses, incidents] of [
    ["gliner", 21, 9],
    ["demo", 44, 18],
    ["nym", 16, 9],
  ] as const) {
    it("reconciles deletion, evidence and output interventions on " + model, () => {
      const match = (r: Record<string, string>) => r.model === model;
      const trials = deletions.filter(match);
      const bad = trials.filter((r) => Number(r.lost) > 0);
      expect(sum(documents.filter(match), "eligible")).toBe(trials.length);
      expect(bad).toHaveLength(losses);
      expect(new Set(bad.map((r) => r.id)).size).toBe(incidents);
      expect(bad.every((r) => r.relation !== "unrelated" && r.label === "1")).toBe(true);
      const attributed = mechanism.filter(match);
      expect(attributed.map(witness)).toEqual(bad.map(witness));
      expect(
        attributed.every(
          (r) =>
            r.crossing === "0" &&
            r.sameLossMask === "1" &&
            r.oracleClean === "1" &&
            r.oracleSameLine === "1" &&
            r.oracleLoss === "0",
        ),
      ).toBe(true);
      const tested = selectors.filter(match);
      expect(tested).toHaveLength(1536);
      expect(
        tested.some(
          (r) => r.role === "private" && r.selector === "quotes" && Number(r.localLost) > 0,
        ),
      ).toBe(true);
      expect(
        new Set(tested.filter((r) => r.selector === "keys" && r.changed === "1").map((r) => r.id)),
      ).toEqual(new Set(["data01"]));
    });
  }
  it("compares Keep and deletion only on the same eligible technical range", () => {
    const views = panel().flatMap(expand);
    const desktop = deletions.filter((r) => r.model === "gliner");
    const atRisk = records("keep").filter((r) => r.before!.includes("1"));
    const matched = atRisk.flatMap((request) => {
      const { id, relation, first, local } = views[Number(request.index)]!;
      expect([request.id, request.relation, request.first]).toEqual([id, relation, first]);
      const proposals = desktop.filter(
        (r) =>
          r.id === id &&
          r.relation === relation &&
          r.first === first &&
          Number(r.start) === local.start &&
          Number(r.end) === local.end,
      );
      expect(proposals.length).toBeLessThanOrEqual(1);
      return proposals.map((proposal) => {
        expect(proposal.before).toBe(request.before);
        return {
          relation,
          keptLoss: Number(request.lost) > 0,
          deletedLoss: Number(proposal.lost) > 0,
        };
      });
    });
    const related = atRisk.filter((r) => r.relation === "compact" || r.relation === "last");
    expect(related).toHaveLength(153);
    expect(new Set(related.map((r) => r.id)).size).toBe(44);
    for (const [relation, count, both, keepOnly] of [
      ["exact", 91, 8, 83],
      ["compact", 85, 10, 0],
      ["last", 67, 1, 0],
      ["unrelated", 84, 0, 0],
    ] as const) {
      const pairs = matched.filter((r) => r.relation === relation);
      expect(pairs).toHaveLength(count);
      expect(pairs.filter((r) => r.keptLoss && r.deletedLoss)).toHaveLength(both);
      expect(pairs.filter((r) => r.keptLoss && !r.deletedLoss)).toHaveLength(keepOnly);
      expect(pairs.some((r) => r.deletedLoss && !r.keptLoss)).toBe(false);
    }
  });
  it("recovers the other line by restoring evidence only for nonidentical references", () => {
    const keep = records("keep");
    const rows = records("exchange");
    expect(rows.map((r) => [r.index, r.before, r.after])).toEqual(
      keep.map((r) => [r.index, r.before, r.after]),
    );
    expect(
      rows.every((r) => r.crossing === "0" && r.localHidden === "1" && r.localKept === "1"),
    ).toBe(true);
    const distinct = rows.filter((r) => r.relation !== "exact");
    expect(distinct.filter((r) => r.before !== r.after)).toHaveLength(11);
    expect(
      distinct.every(
        (r) =>
          r.supplied === r.before &&
          r.withheld === r.after &&
          r.matchesKeptLine === "1" &&
          r.matchesBaselineLine === "1",
      ),
    ).toBe(true);
    const same = rows.filter((r) => r.relation === "exact");
    expect(same).toHaveLength(92);
    expect(same.every((r) => r.supplied === r.after && !r.after!.includes("1"))).toBe(true);
    expect(same.filter((r) => r.withheld === r.after)).toHaveLength(10);
  });
  it("counts source cases and reversed line orders separately for different spellings", () => {
    const trials = records("keep").filter((r) => r.relation !== "exact");
    const losses = trials.filter((r) => Number(r.lost) > 0);
    expect(new Set(losses.map((r) => r.id)).size).toBe(7);
    const labelFirst = losses.filter((r) => r.first === "local");
    expect(labelFirst).toHaveLength(8);
    const reversed = labelFirst.map((r) =>
      trials.find((t) => t.first === "remote" && t.id === r.id && t.relation === r.relation),
    );
    expect(reversed.filter((r) => !r)).toHaveLength(1);
    expect(reversed.filter((r) => r && !r.before!.includes("1"))).toHaveLength(1);
    expect(
      reversed.filter((r) => r && r.before!.includes("1") && r.before === r.after),
    ).toHaveLength(3);
    const preceding = reversed.filter((r) => r && Number(r.lost) > 0);
    expect(preceding).toHaveLength(3);
    expect(preceding).toEqual(losses.filter((r) => r.first === "remote"));
  });
  it("checks remote output literally, including spelling changes, and verifies both salts", () => {
    const keep = records("keep");
    expect(keep).toHaveLength(347);
    expect(keep.filter((r) => r.absent === "1" && Number(r.lost) > 0)).toHaveLength(11);
    const scope = records("scope");
    for (const seed of ["0", "1"]) {
      const rows = scope.filter((r) => r.seed === seed);
      expect(rows.map((r) => r.index)).toEqual(keep.map((r) => r.index));
      expect(rows.every((r) => r.unchanged === "1" && r.priorLiteral === r.scopedLiteral)).toBe(
        true,
      );
      expect(rows.map((r) => Number(r.keepLiteral) - Number(r.priorLiteral))).toEqual(
        keep.map((r) => Number(Number(r.lost) > 0)),
      );
      if (seed === "0") expect(rows.map((r) => r.kept)).toEqual(keep.map((r) => r.kept));
    }
    const publicRows = records("public-keep");
    expect([sum(publicRows, "trials"), sum(publicRows, "lost")]).toEqual([103, 0]);
  });
});
it("rebuilds the draft figures from the recorded masks and replacement types", () => {
  const saved = (name: string) => readFileSync("docs/research/drafts/" + name + ".svg", "utf8");
  expect(invoiceFigure(records("invoice"))).toBe(saved("invoice-orders"));
  expect(keepFigure(records("exchange"))).toBe(saved("keep-evidence"));
});

it("reconciles original and corrected invoice decodes for every order", () => {
  const invoice = records("invoice");
  const desktop = invoice.filter((r) => r.track === "original");
  expect(new Set(desktop.map((r) => r.order)).size).toBe(32);
  expect(desktop.filter((r) => r.types !== "none")).toHaveLength(12);
  expect(
    desktop.every((r) => r.types !== "person" && (r.order!.startsWith("B") || r.types === "none")),
  ).toBe(true);
  expect(
    invoice.every((r) => r.person === r.only && r.person === r.onA && !r.without!.includes("1")),
  ).toBe(true);
  expect(invoice.filter((r) => r.track === "aligned" && r.types === "person")).toHaveLength(32);
});
it("counts changed identifying masks separately from damaged terminal commands", () => {
  const messages = records("messages");
  for (const group of records("programs")) {
    const rows = messages.filter((r) => r.program === group.program && r.track === group.track);
    expect(rows).toHaveLength(192);
    const mentions = rows
      .filter((r) => r.side === "positive")
      .flatMap((r) => r.a!.split("|").map((a, i) => [a, r.b!.split("|")[i]]));
    expect(mentions).toHaveLength(139);
    expect(mentions.filter(([a, b]) => a !== b)).toHaveLength(Number(group.changed));
    expect(sum(rows, "commandsBrokenA")).toBe(Number(group.damagedA));
    expect(sum(rows, "commandsBrokenB")).toBe(Number(group.damagedB));
    expect(rows.every((r) => r.a === r.heldA && r.b === r.heldB)).toBe(true);
  }
});

it("keeps the original-log comparison separate from commands that touch sensitive text", () => {
  const raw = records("raw");
  expect(raw).toHaveLength(384 * 3);
  expect(raw.every((r) => r.sameShape === "1" && r.a === r.heldA && r.b === r.heldB)).toBe(true);
  const changed = raw.filter((r) => r.a !== r.b);
  expect(changed.every((r) => r.overlap === "0" && Number(r.events) > 0)).toBe(true);
  expect(
    changed.map((r) => [r.track, r.id]).sort((a, b) => a.join("/").localeCompare(b.join("/"))),
  ).toEqual([
    ["aligned", "glyph"],
    ["nym", "broadcast"],
    ["nym", "glyph"],
    ["original", "a21"],
  ]);
});

it("joins each isolated terminal probe to a damaged erase command in worker order", () => {
  const { fragments } = JSON.parse(readFileSync("docs/research/transfer/display.json", "utf8")) as {
    fragments: {
      index: number;
      id: string;
      side: string;
      priorChanged: boolean;
      lineChanged: boolean;
      suffix: string;
    }[];
  };
  const rows = records("erase").filter((r) => r.arm === "reset" && r.track === "original");
  expect(rows).toHaveLength(384);
  expect(
    rows.every((r) => r.sameShape === "1" && r.damagedB === "0" && r.damagedHeld === "0"),
  ).toBe(true);
  expect(rows.every((r) => r.held === r.before && r.reverse === r.after)).toBe(true);
  expect(rows.filter((r) => r.before !== r.after).map((r) => r.id)).toEqual([
    "b18",
    "b28",
    "b18",
    "b28",
  ]);
  expect(fragments.map((r) => r.index)).toEqual(
    rows.flatMap((r, i) => (r.fragment === "1" ? [i] : [])),
  );
  expect(fragments).toHaveLength(51);
  for (const fragment of fragments) {
    const row = rows[fragment.index]!;
    expect([row.id, row.side, row.damagedA]).toEqual([fragment.id, fragment.side, "1"]);
    expect(fragment.lineChanged).toBe(true);
    expect(fragment.priorChanged).toBe(fragment.suffix === "S");
  }
  expect(fragments.filter((r) => r.priorChanged)).toHaveLength(12);
});
