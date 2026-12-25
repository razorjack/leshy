import { bigrams } from "../scripts/studies/linkage/bigrams.ts";
import { orders } from "../scripts/studies/linkage/cascade.ts";
import { readFileSync } from "node:fs";
import { table } from "../scripts/studies/revision/tables.ts";
import { duplicateGroups } from "../scripts/studies/linkage/order.ts";
import { classify } from "../scripts/studies/linkage/appearance.ts";
import { presentations } from "../scripts/studies/linkage/paste.ts";
import { pasteResult } from "../scripts/studies/linkage/paste-score.ts";
import { expect, test } from "vite-plus/test";
import { fixed } from "../scripts/studies/linkage/gold.ts";
import {
  development,
  namespace,
  policies,
  salts,
  trials,
} from "../scripts/studies/linkage/panel.ts";
import { appears, search, surrounding } from "../scripts/studies/linkage/search.ts";
import { choose, readSlots } from "../scripts/studies/linkage/reader.ts";
import { evaluate, view } from "../scripts/studies/linkage/score.ts";

test("the observer abstains on ambiguous or damaged fields", () => {
  expect(readSlots(["@@:", "from @@", "<@@>"], "Éla:\nFROM Marta\n<[person]>")).toEqual([
    "éla",
    "",
    "",
  ]);
  expect(readSlots(["@@"], "line\nextra")).toEqual([""]);
  expect(choose("lane", "lane", "lane")).toBe(-1);
  expect(choose("", "lane", "lane")).toBe(-1);
  expect(choose("lee", "lane", "lane")).toBe(1);
});

test("a scoped assignment changes only the intended documents", () => {
  const keys = (policy: "persistent" | "incident" | "document") =>
    (["A", "B", "C"] as const).map((role) => namespace("s", policy, role));
  expect(keys("persistent")).toEqual(["s", "s", "s"]);
  expect(keys("incident")).toEqual(["s/roster", "s", "s"]);
  expect(keys("document")).toEqual(["s/roster", "s", "s/follow"]);
});

test("balanced full names separate an unrelated roster from same-incident utility", async () => {
  for (const policy of policies) {
    for (const trial of trials(development).filter((t) => t.format === "full")) {
      const score = await evaluate(trial, async (ticket) =>
        view(ticket, await fixed(ticket, policy, salts[0]!)),
      );
      const persistent = ["persistent", "opaque"].includes(policy);
      const linked = persistent || ["incident", "opaqueIncident"].includes(policy);
      expect(score.coverage).toBe("111111");
      expect(score.match).toBe(Number(persistent));
      expect(score.decoy).toBe(0);
      expect(score.within).toBe(linked || policy === "document" ? "c" : "-");
      expect(score.across).toBe(linked ? "c" : "-");
      expect(score.bridge).toBe(Number(linked && trial.fail === trial.reply));
    }
  }
});

test("joined and reversed references retain owner order in the absence of edits", () => {
  for (const row of presentations(development)) {
    const index = new Map(
      [row.b, row.c, row.joint, row.reverse].map(({ input }) => [
        input,
        { output: input, replacements: [], leftovers: [] },
      ]),
    );
    const result = pasteResult(row, index);
    const ambiguous = row.style === "shared" || row.style === "twins";
    expect(result.coverage).toBe("000000000000");
    expect(result.within).toBe(ambiguous ? "---" : "ccc");
    expect(result.across).toBe(ambiguous ? "---" : "ccc");
    expect(result.bridge).toBe(ambiguous || row.fail === row.reply ? "111" : "000");
    expect(result.readable).toBe("111");
    expect(result.lost + result.gained).toBe(0);
  }
});

test("appearance decisions separate casing and shape from matching text", () => {
  expect(classify(["Nina Grove", "MAYA FINCH", "LIV PERCH"])[3]).toBe("1");
  expect(classify(["Nina Grove", "Maya Lin Finch", "Liv Perch"])[2]).toBe("0");
  expect(classify(["Nina Grove", "MAYA FINCH", "nina grove"])[0]).toBe("0");
  expect(classify(["Nina Grove", "", "nina grove"])).toBe("----");
});

test("the archived salts preserve detection and isolate the two changes of scope", () => {
  const data = table("trials", "docs/research/linkage");
  expect(data).toHaveLength(72 * 4 * 8 * 10);
  const worker = data.filter((row) => row.source === "worker");
  const index = new Map(
    worker.map((row) => [[row.layout, row.format, row.salt, row.policy].join("/"), row]),
  );
  let matches = 0,
    follow = 0,
    linked = 0,
    strict = 0,
    eligible = 0;
  for (const row of worker) {
    const initial = index.get([row.layout, row.format, 0, "persistent"].join("/"))!;
    if (initial.coverage !== row.coverage) throw Error("changed coverage " + row.layout);
    const other = (policy: string) =>
      index.get([row.layout, row.format, row.salt, policy].join("/"))!;
    if (row.within !== other("persistent").within) throw Error("B changed");
    if (
      row.policy !== "document" &&
      (row.across !== other("persistent").across || row.bridge !== other("persistent").bridge)
    )
      throw Error("B or C changed");
    if (row.policy !== "persistent" && row.match !== other("incident").match)
      throw Error("A changed");
    if (row.salt !== "0" || row.policy !== "persistent") continue;
    for (let i = 0; i < 8; i++) {
      const mask = row.coverage!.slice(6 * i, 6 * i + 6);
      if (row.format === "full") {
        if (i % 2 === 0 && [0, 1, 4].every((j) => mask[j] === "1")) {
          matches += Number(row.match![i]);
          expect(other("incident").match![i]).toBe("0");
        }
        if ([2, 3, 5].every((j) => mask[j] === "1")) {
          follow += Number(row.across![i] === "c");
          expect(other("document").across![i]).toBe("-");
        }
      }
      if (
        row.format === "surname" &&
        mask.slice(2) === "1111" &&
        row.lost!.slice(i * 6 + 2, i * 6 + 6) === "0000"
      ) {
        strict++;
        expect(row.across![i]).toBe("-");
        if (i % 2 === Math.floor(i / 2) % 2) {
          eligible++;
          linked += Number(row.bridge![i]);
        }
      }
    }
  }
  expect({ matches, follow, strict, eligible, linked }).toEqual({
    matches: 158,
    follow: 313,
    strict: 270,
    eligible: 135,
    linked: 88,
  });
});

test("joint submission hides offsetting changes in full-name attribution", () => {
  const data = table("paste", "docs/research/linkage");
  expect(data).toHaveLength(72 * 8 * 8 * 8);
  const primary = data.filter(
    (r) =>
      r.salt === "0" && r.style === "full" && r.coverage === "111111111111" && r.readable === "111",
  );
  expect(primary).toHaveLength(262);
  const flips = primary.filter((r) => r.across![0] !== r.across![1]);
  expect(flips.filter((r) => r.across![0] === "c")).toHaveLength(4);
  expect(flips.filter((r) => r.across![1] === "c")).toHaveLength(4);
  expect(new Set(flips.map((r) => r.id)).size).toBe(5);
  const replay = JSON.parse(readFileSync("docs/research/linkage/types.json", "utf8")) as {
    id: string;
    order: number;
    fail: number;
    reply: number;
    forward: boolean;
    backward: boolean;
  }[];
  expect(replay.map((r) => [r.id, r.order, r.fail, r.reply].join("/"))).toEqual(
    flips.map((r) => [r.id, r.order, r.fail, r.reply].join("/")),
  );
  expect(replay.every((r) => r.forward && r.backward)).toBe(true);
});

test("appearance decisions on readable exact person pairs need no mapping or salt", () => {
  const data = table("appearance", "docs/research/linkage");
  const expected: Record<string, [number, number, number]> = {
    pl: [84, 74, 0],
    de: [86, 67, 0],
    length: [96, 96, 96],
    upper: [78, 78, 78],
  };
  for (const [style, counts] of Object.entries(expected)) {
    const index = { pl: 1, de: 1, length: 2, upper: 3 }[style]!;
    const subset = data.filter((r) => r.salt === "0" && r.style === style);
    const bad = new Set(
      subset
        .filter((r) => r.person !== "1111" || r.covered !== "1111" || r.parsed !== "1111")
        .map((r) => r.layout),
    );
    const exact = subset.filter((r) => !bad.has(r.layout));
    const correct = (arm: string) =>
      exact
        .filter((r) => r.arm === arm)
        .reduce(
          (sum, r) => sum + Number(r.zero![index] === "0") + Number(r.one![index] === "1"),
          0,
        );
    expect([(exact.length * 2) / 3, correct("rotated"), correct("english")]).toEqual(counts);
  }
});

test("the directory reader gets no private format and keeps all competing public matches", () => {
  const values = new Map([
    ["rémi", 1],
    ["rémi lee", 37],
  ]);
  expect(search(["owner=RE\u0301MI Lee!"], values)).toBe("1+11");
  expect(search(["rémi", "lee"], values)).toBe("1");
  expect(search(["rémi2", "Örémi", "rémi\u0307"], values)).toBe("-");
  expect(appears("élise_lee2_lee", "lee")).toBe(true);
  expect(appears("𐐀lee", "lee")).toBe(false);
  expect(appears("a", "")).toBe(false);
});

test("context removes the entire private field even across shifted or crossing edits", () => {
  const mark = { start: 4, end: 9 };
  expect(surrounding(mark, { output: "1234Alice!", replacements: [] })).toEqual(["1234", "!"]);
  expect(
    surrounding(mark, {
      output: "LONG34ABCD!",
      replacements: [
        { sourceStart: 0, sourceEnd: 2, start: 0, end: 4 },
        { sourceStart: 4, sourceEnd: 9, start: 6, end: 10 },
      ],
    }),
  ).toEqual(["LONG34", "!"]);
  expect(
    surrounding(mark, {
      output: "123XicYYY!",
      replacements: [
        { sourceStart: 3, sourceEnd: 6, start: 3, end: 4 },
        { sourceStart: 8, sourceEnd: 10, start: 6, end: 9 },
      ],
    }),
  ).toEqual(["123", "!"]);
});

test("keeping a public word and deleting its line are separate checks on candidate rejection", () => {
  const dir = "docs/research/linkage";
  const first = table("reservation", dir);
  const next = table("word", dir);
  const originals = (rows: typeof first) => rows.filter((r) => r.arm === "original");
  expect(originals(next)).toEqual(originals(first));
  expect(next).toHaveLength(1043 * 2 * 2 * 2);
  expect(first).toHaveLength(next.length * 2);
  const all = first.concat(next.filter((r) => r.arm === "word"));
  expect(all.every((r) => r.valid === "1")).toBe(true);
  expect(
    all
      .filter((r) => r.hit === "0")
      .every((r) => r.intervention === "0" && r.duplicate === "0" && r.stale === "0"),
  ).toBe(true);
  const stale = first.filter((r) => r.arm === "present" && r.stale === "1");
  expect(stale).toMatchObject([
    { salt: "3", pool: "english", source: "93", index: "89", upper: "0" },
  ]);
  expect(
    next
      .filter((r) => r.arm === "word")
      .every((r) => r.stale === "0" && r.duplicate === "0" && r.hit === r.intervention),
  ).toBe(true);
});

test("the Keep screen counts opportunities separately from the corrections actually run", () => {
  const dir = "docs/research/linkage";
  const data = table("collisions-summary", dir);
  const receipts = JSON.parse(readFileSync(dir + "/collision.json", "utf8")) as {
    summary: {
      salt: number;
      pool: string;
      n: number;
      eligible: number;
      opportunities: number;
      projected: number[];
    }[];
  };
  expect(receipts.summary).toHaveLength(24);
  for (const { salt, pool, n, eligible, opportunities, projected } of receipts.summary) {
    expect(eligible).toBe(n);
    expect(projected[0]).toBeCloseTo(opportunities / (n * (n - 1)), 12);
    const rows = data.filter((r) => r.pool === pool && r.salt === String(salt));
    expect(rows.length).toBe(opportunities ? 4 : 0);
    for (const row of rows) {
      expect([row.n, row.eligible, row.restored, row.privateCovered].map(Number)).toEqual(
        Array(4).fill(opportunities),
      );
      expect(row.splice).toBe("0");
      expect(Number(row.collision)).toBe(Number(row.hit) * opportunities);
    }
  }
});

test("the probability of a duplicated display is exact over every size of a small directory", () => {
  const values = "aaabbcde".split("");
  for (let k = 1; k <= values.length; k++) {
    let total = 0,
      duplicates = 0;
    for (let mask = 1; mask < 2 ** values.length; mask++) {
      const group = values.filter((_, i) => mask & (1 << i));
      if (group.length !== k) continue;
      total++;
      if (new Set(group).size !== k) duplicates++;
    }
    expect(duplicateGroups([3, 2, 1, 1, 1], k)).toEqual({
      k,
      total: String(total),
      duplicates: String(duplicates),
      fraction: duplicates / total,
    });
  }
});

test("reversing the selected pairs changes both assignments only on shared displays", () => {
  const cases = table("order", "docs/research/linkage");
  expect(cases).toHaveLength(2 * (66 + 1024));
  expect(cases.filter((r) => r.pool === "given" && r.hit === "1")).toHaveLength(66);
  expect(
    cases.every(
      (r) =>
        r.hit === r.same &&
        r.first === "c" &&
        r.second === (r.hit === "1" ? "w" : "c") &&
        r.changeX === r.hit &&
        r.changeY === r.hit,
    ),
  ).toBe(true);
});

test("the full-line search recovers covered names when edits break private templates", () => {
  const dir = "docs/research/linkage";
  const data = table("roster", dir);
  expect(data).toHaveLength(8 * 150);
  for (const salt of salts.keys()) {
    const rows = data.filter((row) => row.salt === String(salt) && row.style === "full");
    const directory = (policy: string) =>
      rows.find((r) => r.policy === policy)!.displays!.split(".");
    const same = directory("persistent"),
      other = directory("incident");
    const known = new Set(same.concat(other));
    const layouts = new Set<string>();
    let n = 0,
      matched = 0,
      recovered = 0;
    for (const row of rows.filter((r) => r.policy === "query")) {
      const slots = row.displays!.split("."),
        search = row.anywhere!.split("."),
        context = row.context!.split(".");
      for (const [i, state] of row.states!.split("").entries()) {
        if (!"1e".includes(state)) continue;
        n++;
        const hits = search[i]!.split("+").filter((id) => known.has(id));
        if (context[i]!.split("+").some((id) => known.has(id))) throw Error("full name in context");
        if (state === "e") {
          if (hits.length !== 1 || hits[0] !== same[i] || other.includes(hits[0]!))
            throw Error("unexpected search answer");
          if (slots[i] === same[i]) matched++;
          else if (slots[i] === "-") {
            recovered++;
            layouts.add(row.id!);
          }
        } else if (hits.length) throw Error("match without exact person edit");
      }
    }
    expect([n, matched, recovered, layouts.size]).toEqual([8460, 7082, 1019, 24]);
  }
});

test("wrong candidate matches can be part of an address even when the name was fully edited", () => {
  const rows = table("provenance", "docs/research/linkage").filter(
    (r) => r.salt === "0" && r.policy === "persistent" && r.style === "last",
  );
  expect(rows).toHaveLength(126);
  expect(new Set(rows.map((r) => r.actor + "/" + r.candidate)).size).toBe(13);
  expect(rows.filter((r) => r.origin === "exact_address")).toHaveLength(28);
  expect(rows.every((r) => r.context === "0")).toBe(true);
});

test("the three-actor replay enumerates every nonempty ordered subset once", () => {
  const cases = orders([1, 2, 3]);
  expect(new Set(cases.map((ids) => ids.join("."))).size).toBe(15);
  expect([1, 2, 3].map((n) => cases.filter((ids) => ids.length === n).length)).toEqual([3, 6, 6]);
});

test("joint last-word directories trade almost equal numbers of right and wrong answers for abstentions", () => {
  const dir = "docs/research/linkage";
  const groups = table("joint-summary", dir).filter(
    (row) =>
      row.salt === "0" && row.subset === "covered" && row.present === "1" && row.style === "last",
  );
  const sum = (field: string) => groups.reduce((n, r) => n + Number(r[field]), 0);
  expect(sum("n")).toBe(7423 * 16);
  expect(sum("join_changed")).toBe(273);
  expect(sum("joint_right") - sum("single_right")).toBe(136);
  expect(sum("joint_wrong") - sum("single_wrong")).toBe(137);
  expect(sum("single_skip") - sum("joint_skip")).toBe(273);
  const rows = table("joint-cards", dir);
  expect(rows.every((row) => row.states === "e".repeat(96))).toBe(true);
  expect(
    rows
      .filter((row) => row.style === "full")
      .every((row) => row.joined === "0".repeat(32) && row.reversed === row.joined),
  ).toBe(true);
  const tied = rows.filter((row) => row.salt === "0" && row.joined!.includes("1"));
  expect(tied.map((r) => r.group)).toEqual(["10", "26", "50"]);
  for (const row of tied) {
    const changed = row
      .actors!.split(".")
      .filter((_, i) => row.reversed![i] === "1")
      .sort();
    expect(changed).toEqual(["119", "98"]);
  }
});

test("inserting or removing the intermediate occupied name reverses all four third-name changes", () => {
  const rows = JSON.parse(readFileSync("docs/research/linkage/owners.json", "utf8")) as Record<
    string,
    string[]
  >[];
  expect(rows).toHaveLength(4);
  for (const r of rows) {
    const [a, b, c] = r.isolated!;
    const changed = r.together![2];
    expect(a).toBe(b);
    expect(b).not.toBe(c);
    expect(changed).not.toBe(c);
    expect(r.together).toEqual([a, c, changed]);
    expect(r.skipFirst).toEqual([a, b, c]);
    expect(r.skipSecond).toEqual([a, c, c]);
    expect(r.addFirst).toEqual([c, changed]);
    expect(r.addSecond).toEqual([changed]);
    expect(r.placebo).toEqual([b, c]);
  }
});

test("the disjoint directory screen separates duplicate assignments from original-word exclusions", () => {
  const dir = "docs/research/linkage";
  const data = table("transfer-summary", dir).filter(
    (r) => r.subset === "covered" && r.present === "1" && r.format !== "parsed",
  );
  expect(data).toHaveLength(80);
  expect(data.filter((r) => r.style === "full").every((r) => r.changed === "0")).toBe(true);
  for (const salt of salts.keys()) {
    const cases = data.filter((r) => r.style === "last" && r.salt === String(salt));
    const total = (field: string) => cases.reduce((a, r) => a + Number(r[field]), 0);
    expect(total("n")).toBe(5093);
    expect(total("new_right")).toBeGreaterThan(0);
    expect(total("new_wrong")).toBeGreaterThan(0);
    if (!salt)
      expect([total("new_right"), total("new_wrong"), total("other"), total("tied")]).toEqual([
        13, 16, 1, 29,
      ]);
  }
  const audit = JSON.parse(readFileSync(dir + "/transfer-audit.json", "utf8")) as {
    others: number[];
    blocked: number;
    pair?: string;
    forward: string;
    opposite?: string;
    alone?: string;
    kept?: string;
    neighbor?: string;
    value: string;
  }[];
  expect(audit).toHaveLength(61);
  const originally = audit.filter((r) => r.others.length === 0);
  expect(originally).toHaveLength(7);
  for (const r of originally) {
    expect(r.blocked).toBeGreaterThanOrEqual(0);
    expect(r.pair).not.toBe(r.value);
    expect([r.pair, r.opposite]).toEqual([r.forward, r.forward]);
    expect([r.alone, r.kept, r.neighbor]).toEqual([r.value, r.value, r.value]);
  }
});

test("desktop controls reproduced duplicate displays, order and the three-person change", () => {
  const data = JSON.parse(readFileSync("docs/research/linkage/controls.json", "utf8")) as {
    corrections: {
      input: string;
      duplicate: boolean;
      copied: boolean;
      undo: boolean;
      control: string;
    }[];
    releases: { result: string; copied: boolean }[];
  };
  for (const control of ["text", "table"]) {
    const records = data.corrections.filter((r) => r.control === control);
    expect(records.map((r) => r.duplicate)).toEqual([true, false, true, false]);
    expect(records.every((r) => r.copied && r.undo)).toBe(true);
  }
  expect(data.releases.every((r) => r.copied)).toBe(true);
  expect(
    data.releases.map((r) =>
      r.result
        .split("\n")
        .map((line) => line.split("=")[1]!.replaceAll('"', ""))
        .join(" "),
    ),
  ).toEqual([
    "Braxton",
    "Braxton",
    "Braxton Salvador",
    "Braxton Della",
    "Ellis",
    "Janie Ellis",
    "Janie Ellis",
    "Janie Ellis Garrett",
    "Ellis Janie Jay",
  ]);
});

test("the alternate reader drops pairs shared by both lines without joining across removed fields", () => {
  expect(
    bigrams(["Desk chat: Tess Lee"], ["Desk chat: Ian Bell"], ["Desk chat: Ian Bell"]),
  ).toEqual({ all: -2, distinct: 1 });
  expect(bigrams(["Tess", "Lee"], ["Ian Bell"], ["Tess Lee"])).toEqual({ all: -1, distinct: -1 });
  expect(bigrams(["Rémi Li"], ["Dara Lee"], ["RE\u0301MI Li"])).toEqual({ all: 0, distinct: 0 });
});

test("the reader comparison holds both sets of 407 releases fixed across all eight salts", () => {
  const data = table("bigrams-summary", "docs/research/linkage/demo").filter(
    (r) =>
      r.style === "full" &&
      r.subset === "both" &&
      r.policy === "persistent" &&
      r.method === "Distinct",
  );
  expect(data).toHaveLength(16);
  for (const row of data) {
    const counts = [row.n, row.templateRight, row.right, row.wrong].map(Number);
    expect(counts).toEqual(row.pipeline === "desktop" ? [407, 251, 356, 0] : [407, 346, 355, 0]);
  }
});

test("the two workers agree about exact person edits even when decoding changes the answer", () => {
  const cases = table("pipelines", "docs/research/linkage/demo").filter(
    (r) => r.panel === "transfer" && r.subset === "exact",
  );
  expect(cases).toHaveLength(8 * 2 * 6 * 3 * 2);
  expect(cases.every((r) => r.changed === "0")).toBe(true);
  const primary = cases.filter(
    (r) => r.style === "full" && r.salt === "0" && r.arm === "single" && r.task === "present",
  );
  for (const [format, answers] of [
    ["form", "0"],
    ["parsed", "266"],
  ]) {
    expect(primary.find((r) => r.format === format)).toMatchObject({
      n: "266",
      desktop: answers,
      demo: answers,
    });
  }
});

test("only seven absent directory offsets produce a false full-name match", () => {
  const data = table("rotation-summary", "docs/research/linkage/demo").filter(
    (r) => r.subset === "both" && r.salt === "all" && r.style === "full" && r.mode === "Same",
  );
  for (const pipeline of ["desktop", "demo"]) {
    const offsets = data.filter((r) => r.pipeline === pipeline && Number(r.offset) > 0);
    expect(offsets).toHaveLength(31);
    expect(offsets.filter((r) => Number(r.wrong) > 0)).toHaveLength(7);
    expect(
      offsets.every((r) => r.right === "0" && Number(r.wrong) + Number(r.skip) === 37752),
    ).toBe(true);
    const all = data.find((r) => r.pipeline === pipeline && r.offset === "absent");
    expect(all).toMatchObject({ pairs: "6", wrong: pipeline === "desktop" ? "31" : "38" });
  }
});

test("the reply from a third person can match an action solely through INFO msg", () => {
  const first =
    'time=08:10 level=INFO msg="paused compaction" stream=orders actor="Lindsay Hickle"';
  const second = 'time=08:12 level=INFO actor="Josefina Hand" msg="added broker" rack=west';
  const reply =
    'time=08:20 level=INFO msg="requested lag report" actor="Serena Hodkiewicz" scope=cluster';
  const match = (line: string) => bigrams([first], [second], [line]);
  expect(match(reply)).toEqual({ all: -2, distinct: 0 });
  expect(match(reply.replace("INFO msg=", "INFO note="))).toEqual({ all: -2, distinct: -1 });
  expect(match(reply.replace("scope=cluster", "scope=all"))).toEqual({ all: -2, distinct: 0 });
  expect(
    match(
      reply.replace(
        'INFO msg="requested lag report" actor="Serena Hodkiewicz"',
        'INFO actor="Serena Hodkiewicz" msg="requested lag report"',
      ),
    ),
  ).toEqual({ all: -2, distinct: 1 });
});

test("adding a third author exposes choices that survive removing every relevant name", () => {
  const data = table("outsider-summary", "docs/research/linkage/demo").filter(
    (r) => r.style === "full" && r.subset === "both" && r.omit === "none",
  );
  expect(data).toHaveLength(48);
  for (const row of data) {
    expect([row.blocks, row.layouts, row.wrong]).toEqual(["179", "50", "0"]);
    expect(row.false).toBe(row.surviving);
    if (row.method === "Template") expect(row.false).toBe("0");
    if (row.method === "Distinct") expect([row.false, row.affected]).toEqual(["29", "8"]);
  }
});
