import { readFileSync } from "node:fs";
import { expect, it } from "vite-plus/test";
import { table } from "../scripts/studies/revision/tables.ts";
import { scenarios } from "../scripts/studies/revision/fixtures.ts";
import { digest } from "../scripts/climb/score.ts";

const directory = "docs/research/revision";
const rows = (name: string) => table(name, directory);
type Row = ReturnType<typeof rows>[number];
const read = <T>(name: string): T =>
  JSON.parse(readFileSync(directory + "/" + name + ".json", "utf8"));
const sum = (list: Row[], key: string) => list.reduce((n, r) => n + Number(r[key]), 0);

it("distinguishes restoring a line from preserving the target", () => {
  const all = rows("lines");
  expect(all).toHaveLength(347);
  const other = all.filter((r) => r.relation !== "exact");
  expect(other).toHaveLength(255);
  expect(other.every((r) => r.off === r.supplied && r.on === r.withheld)).toBe(true);
  expect(other.filter((r) => r.before !== r.after)).toHaveLength(11);
  expect(other.filter((r) => r.before === r.after && r.off !== r.on).map((r) => r.index)).toEqual([
    "610",
  ]);
  const controls = all.filter((r) => r.control);
  expect(controls).toHaveLength(124);
  expect(controls.every((r) => r.before === r.controlMask)).toBe(true);
  expect(controls.filter((r) => r.off !== r.control)).toHaveLength(3);
  type Example = { index: number } & Record<
    "off" | "on" | "supplied" | "withheld",
    { output: string; line: string }
  >;
  for (const sample of read<Example[]>("exchange-examples")) {
    const row = all.find((r) => Number(r.index) === sample.index)!;
    for (const name of ["off", "on", "supplied", "withheld"] as const) {
      const text = sample[name].output.split("\n")[row.first === "local" ? 1 : 0];
      expect(digest(text)).toBe(row[name]);
    }
  }
});

it("checks both directions of the four gains and the omission control", () => {
  type Gain = Record<
    "before" | "after" | "omitted" | "originalSeed" | "shorterSeed",
    { remote: string }
  >;
  const gains = read<Gain[]>("gains");
  expect(gains).toHaveLength(4);
  for (const r of gains) {
    expect(r.before.remote).not.toContain("1");
    expect(r.after.remote).toContain("1");
    expect(r.omitted.remote).toBe(r.before.remote);
    expect(r.originalSeed.remote).toBe(r.before.remote);
    expect(r.shorterSeed.remote).toBe(r.after.remote);
  }
});

it("matches every repair to the personal use with the same spelling and order, including abstentions", () => {
  const all = table("selectors");
  const key = (r: Row) => [r.id, r.relation, r.first].join("/");
  for (const [model, repairs, harm] of [
    ["gliner", 151, 152],
    ["demo", 103, 125],
    ["nym", 138, 151],
  ] as const) {
    const cases = all.filter((r) => r.model === model && r.selector === "quotes");
    const technical = cases.filter((r) => r.role === "technical");
    const personal = new Map(cases.filter((r) => r.role === "private").map((r) => [key(r), r]));
    expect(technical).toHaveLength(384);
    expect(personal.size).toBe(384);
    expect(technical.filter((r) => r.regions === "0")).toHaveLength(232);
    const fixed = technical.filter((r) => Number(r.localLost) > 0);
    expect(fixed).toHaveLength(repairs);
    expect(fixed.every((r) => Number(personal.get(key(r))!.localLost) > 0)).toBe(true);
    expect([...personal.values()].filter((r) => Number(r.localLost) > 0)).toHaveLength(harm);
  }
});

it("checks direct, outside and incomplete corrections separately", () => {
  const all = rows("scopes");
  expect(all).toHaveLength(1680 * 5);
  for (const [name, arm, direct, outside, incomplete, changed] of [
    ["review-public", "keep", 9809, 20, 18, 37],
    ["review-public", "early", 9891, 20, 0, 40],
    ["review-public", "equality", 9891, 20, 0, 37],
    ["review-public", "late", 9891, 0, 0, 0],
    ["review-public", "single", 9074, 0, 0, 0],
    ["keep", "keep", 851, 87, 0, 12],
    ["keep", "equality", 851, 87, 0, 12],
    ["keep", "early", 851, 87, 0, 12],
    ["keep", "late", 851, 0, 0, 0],
    ["keep", "single", 0, 0, 0, 0],
  ] as const) {
    const subset = all.filter((r) => r.name === name && r.arm === arm);
    expect(subset).toHaveLength(name === "keep" ? 347 : 1333);
    expect(["direct", "outside", "incomplete", "changed"].map((k) => sum(subset, k))).toEqual([
      direct,
      outside,
      incomplete,
      changed,
    ]);
    if (!changed) expect(sum(subset, "identical")).toBe(subset.length);
  }
  const trials =
    read<{ forced: boolean; kept: string; late: string; overlay: string }[]>("collision");
  expect(trials).toHaveLength(4);
  for (const r of trials) {
    expect(r.kept).toBe(r.late);
    expect(r.kept === r.overlay).toBe(!r.forced);
    expect(new Set(r.kept.split("\n")).size).toBe(r.forced ? 1 : 2);
  }
  const ui =
    read<
      { control: string; duplicate: boolean; copied: boolean; undo: boolean; changed: boolean }[]
    >("ui");
  expect(
    ui.filter((r) => r.duplicate && r.copied && r.undo && r.changed).map((r) => r.control),
  ).toEqual(["text", "table"]);
});

it("locates the additional disclosures from enforcing the final equality check", () => {
  const all = rows("scopes").filter((r) => r.name === "review-public");
  const key = (r: Row) => r.index + "/" + r.start;
  const prior = new Map(all.filter((r) => r.arm === "keep").map((r) => [key(r), r]));
  const changes = all
    .filter((r) => r.arm === "equality")
    .map((r) => {
      const before = prior.get(key(r))!;
      return {
        direct: Number(r.direct) - Number(before.direct),
        other: r.outside !== before.outside,
      };
    });
  expect(changes.every((r) => !r.other && r.direct >= 0)).toBe(true);
  expect(changes.filter((r) => r.direct > 0)).toHaveLength(4);
  expect(changes.reduce((total, r) => total + r.direct, 0)).toBe(82);
});

it("conditions the trailing reset comparison on original ranges", () => {
  const all = rows("filter");
  const key = (r: Row) => r.index + "/" + r.start;
  const baseline = all.filter((r) => r.source === "original");
  const failed = new Set(baseline.filter((r) => r.normal === "1").map(key));
  expect(failed.size).toBe(18);
  expect(sum(baseline, "on")).toBe(0);
  for (const [source, eligible, failures, off] of [
    ["held", 1331, 17, 17],
    ["fresh", 1083, 12, 11],
  ] as const) {
    const same = all.filter(
      (r) => r.source === source && r.sameBaseline === "1" && r.sameSelection === "1",
    );
    expect(same).toHaveLength(eligible);
    expect(sum(same, "normal")).toBe(0);
    const retained = same.filter((r) => failed.has(key(r)));
    expect(retained).toHaveLength(failures);
    expect(sum(retained, "off")).toBe(off);
  }
});

it("finds unchanged final words despite 52 new misses using the worker ranges", () => {
  const people = rows("components");
  const block = new Map(people.filter((r) => r.view === "block").map((r) => [r.id, r]));
  const target = people.filter((r) => r.view === "target");
  expect(block.size).toBe(65);
  expect(new Set(target.map((r) => r.id)).size).toBe(65);
  for (const r of target) {
    expect(r.last).toBe(block.get(r.id)!.last);
    expect(r.full!.endsWith(r.last!)).toBe(true);
  }
  const missed = (list: Row[], field: string) =>
    list.filter((r) => !r[field]!.includes("1")).length;
  expect([
    missed([...block.values()], "full"),
    missed(target, "full"),
    missed(target, "last"),
  ]).toEqual([1, 53, 60]);
  const batches = read<{ count: number; differences: number[] }[]>("worker");
  expect(batches.reduce((n, r) => n + r.count, 0)).toBe(5734);
  expect(batches.flatMap((r) => r.differences)).toEqual([]);
});

it("counts opposite changes at identical positions and checks all directed replays", () => {
  for (const [suite, n, desktop, alternate] of [
    ["old", 139, 0, 3],
    ["new", 768, 0, 34],
    ["substitutions", 39, 2, 3],
  ] as const) {
    const masks = rows(suite + "-masks");
    expect(masks).toHaveLength(2 * n);
    for (const r of masks) {
      const opposite = r
        .base!.split("")
        .filter((v, i) => v === r.both![i] && v !== r.technical![i] && v !== r.sensitive![i]);
      expect(opposite).toHaveLength(Number(r.reversed));
    }
    const changed = masks.filter((r) => Number(r.reversed) > 0);
    expect(changed.filter((r) => r.track === "original")).toHaveLength(desktop);
    expect(changed.filter((r) => r.track === "aligned")).toHaveLength(alternate);
    if (suite === "new") expect(new Set(changed.map((r) => r.id!.split("-")[1])).size).toBe(4);
    const edges = rows(suite + "-edges");
    expect(edges).toHaveLength(n * 16);
    expect(edges.every((r) => r.held === r.frozen)).toBe(true);
    expect(
      edges.filter((r) => Math.abs(Number(r.from) - Number(r.to)) === 1 && r.held !== r.start),
    ).toEqual([]);
  }
  const single = rows("old-sites").filter((r) => r.track === "original" && Number(r.reverse) > 0);
  expect(single.map((r) => [r.id, r.site, r.reverse])).toEqual([
    ["b10", "0", "4"],
    ["b10", "1", "4"],
  ]);
});

it("matches the two invoice calls through merging and filtering", () => {
  type Span = { start: number; end: number; type: string; score: number };
  type Example = {
    id: string;
    j: number;
    call: Record<"ids" | "attention" | "wordMask", number[]>;
    original: { adjacent: Span[]; merged: Span[] };
  };
  const pair = read<{ examples: Example[] }>("decode").examples.filter((r) => r.id === "b21");
  const a = pair.find((r) => r.j === 0)!,
    b = pair.find((r) => r.j === 4)!;
  expect(a.call.ids).toHaveLength(90);
  expect(a.call.ids.flatMap((id, i) => (b.call.ids[i] === id ? [] : [i]))).toEqual([10, 13]);
  expect(a.call.attention).toEqual(b.call.attention);
  expect(a.call.wordMask).toEqual(b.call.wordMask);
  const touching = (s: Span) => s.start < 142 && s.end > 129;
  expect(a.original.adjacent.filter(touching).map((s) => s.type)).toEqual(["org"]);
  expect(a.original.merged.filter(touching)).toHaveLength(0);
  expect(b.original.merged.filter(touching).map((s) => s.type)).toEqual(["address"]);
});

it("reconciles all invoice texts with the archived hashes", () => {
  const examples = read<{ track: string; order: string; text: string }[]>("invoices");
  const tableRows = table("invoice");
  expect(examples).toHaveLength(64);
  for (const { track, order, text } of examples) {
    expect(digest(text)).toBe(
      tableRows.find((r) => r.track === track && r.order === order)!.output,
    );
  }
  const alternate = examples.filter((r) => r.track === "aligned");
  expect(alternate.filter((r) => r.text.endsWith("by=Trevor Swift"))).toHaveLength(32);
  expect(alternate.filter((r) => r.text.includes("Ridgepetal Labs"))).toHaveLength(2);
  expect(alternate.filter((r) => r.text.startsWith("klein.created"))).toHaveLength(4);
});

it("pairs projection outcomes by incident and side within each jq order", () => {
  const jq = rows("parse").filter((r) => r.program === "jq");
  const key = (r: Row) => r.id + "/" + r.side;
  for (const order of ["A", "B"]) {
    const group = jq.filter((r) => r.order === order);
    const before = new Map(group.filter((r) => r.arm === "ee").map((r) => [key(r), r]));
    const after = group.filter((r) => r.arm === "pe");
    expect(before.size).toBe(192);
    expect(new Set(after.map(key))).toEqual(new Set(before.keys()));
    const broken = after.filter((r) => r.invalid === "1");
    expect(broken.map(key).sort()).toEqual(["a19/positive", "c21/clean", "c21/positive"]);
    expect(broken.every((r) => before.get(key(r))!.invalid === "0")).toBe(true);
    expect(
      after.filter((r) => r.invalid === "0" && before.get(key(r))!.invalid === "1"),
    ).toHaveLength(order === "A" ? 13 : 4);
    expect(
      after
        .filter((r) => r.invalid === "0" && r.altered === "1")
        .map(key)
        .sort(),
    ).toEqual(["c17/clean", "c17/positive"]);
  }
});

it("checks which word gained coverage when the person moved to the first line", () => {
  const baseline = new Map(
    rows("new-masks")
      .filter((r) => r.track === "original")
      .map((r) => [r.id, r.base!]),
  );
  const pairs = scenarios("new").filter((r) => r.id.endsWith("-tech"));
  expect(pairs).toHaveLength(384);
  let gains = 0;
  for (const { id, row } of pairs) {
    const person = row.marks.find((m) => m.role === "person")!;
    const [first, last] = row.input.slice(person.start, person.end).split(" ");
    const before = baseline.get(id)!;
    const after = baseline.get(id.replace(/-tech$/, "-person"))!;
    const full = "1".repeat(first!.length + last!.length);
    if (before === full) expect(after).toBe(full);
    else {
      expect(before).toBe("0".repeat(full.length));
      expect(after).toBe("1".repeat(first!.length) + "0".repeat(last!.length));
      gains++;
    }
  }
  expect(gains).toBe(336);
});

it("distinguishes opportunities to gain coverage from opportunities to lose it", () => {
  const demo = table("deletions").filter((r) => r.model === "demo");
  const gains = demo.filter((r) => Number(r.gained) > 0);
  expect(demo).toHaveLength(211);
  expect(sum(demo, "atRisk")).toBe(171);
  expect(demo.filter((r) => r.before!.includes("0"))).toHaveLength(47);
  expect(gains).toHaveLength(4);
  expect(sum(gains, "atRisk")).toBe(0);
});

it("separates consumer errors from changed commands", () => {
  const parses = rows("parse");
  expect(parses).toHaveLength(3072);
  expect(sum(parses, "duplicate")).toBe(0);
  const jq = parses.filter((r) => r.program === "jq" && r.arm === "ee");
  expect([sum(jq, "invalid"), sum(jq, "altered")]).toEqual([17, 22]);
  expect(
    jq.filter((r) => r.altered === "0" && Number(r.splitEscapes) > 0).map((r) => r.index),
  ).toEqual(["234"]);
  const state = read<{
    conditions: { different: number }[];
    fragments: { index: number; earlier: boolean; current: boolean; occupied: boolean }[];
    screens: { documents: number }[];
  }>("state");
  expect(state.screens.reduce((n, r) => n + r.documents, 0)).toBe(3814);
  expect(state.conditions.map((r) => r.different)).toEqual([0, 384]);
  const pair = table("projection").filter(
    (r) =>
      r.program === "grep" &&
      r.track === "original" &&
      r.arm === "ee" &&
      r.id === "a14" &&
      r.side === "positive",
  );
  expect(pair.map((r) => [r.order, r.mask, r.invalid, r.damaged])).toEqual(
    ["A", "B"].map((order) => [order, "1".repeat(26), "1", "1"]),
  );
  for (const flag of [false, true]) {
    const group = state.fragments.filter((r) => r.occupied === flag);
    expect([26, 218].map((index) => group.find((r) => r.index === index)!.earlier)).toEqual([
      false,
      true,
    ]);
    expect(group.filter((r) => r.current)).toHaveLength(51);
    expect(group.filter((r) => r.earlier)).toHaveLength(12);
  }
});

it("does not mistake the same generated name for twelve independent initial letters", () => {
  const samples = rows("salts");
  expect(samples).toHaveLength(33 * 384);
  const original = samples.filter((r) => r.seed === "0");
  expect(original.filter((r) => r.intersect !== "0")).toHaveLength(67);
  expect(sum(original, "damaged")).toBe(65);
  const scroll = original.filter((r) => r.point === "83");
  expect(scroll).toHaveLength(12);
  expect(new Set(scroll.map((r) => r.fake)).size).toBe(1);
  const fresh = samples.filter((r) => r.seed !== "0");
  expect(fresh.some((r) => r.point === "83")).toBe(false);
  const hidden = fresh.filter((r) => r.intersect !== "0" && r.damaged === "0");
  expect(hidden.every((r) => r.point === "75")).toBe(true);
  expect(new Set(hidden.map((r) => r.seed)).size).toBe(5);
  expect(hidden).toHaveLength(50);
});
