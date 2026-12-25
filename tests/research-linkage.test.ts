import { table } from "../scripts/studies/revision/tables.ts";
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
