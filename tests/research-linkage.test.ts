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
