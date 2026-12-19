import { describe, expect, it } from "vite-plus/test";
import {
  assess,
  begin,
  decide,
  incumbent,
  type Campaign,
  type Run,
} from "../scripts/climb/campaign.ts";
import { developmentCases, type Case } from "../scripts/climb/data.ts";
import { validationCases } from "../scripts/climb/validation.ts";
import { evaluate, replay } from "../scripts/climb/evaluate.ts";
import { compare, digest, report, score } from "../scripts/climb/score.ts";
import type { ScrubResult } from "../src/core/types.ts";

const person: Case = {
  id: "person",
  format: "test",
  input: "By Jan Fox",
  gold: [{ start: 3, end: 10, type: "person" }],
};
const replace = (input: string, start: number, end: number, fake = "X"): ScrubResult => ({
  output: input.slice(0, start) + fake + input.slice(end),
  leftovers: [],
  replacements: [
    {
      start,
      end: start + fake.length,
      sourceStart: start,
      sourceEnd: end,
      fake,
      type: "person",
      detector: "person",
      label: "Person",
    },
  ],
});

describe("climbing protocol", () => {
  it("keeps development and validation separate and transforms annotations with the input", () => {
    const dev = developmentCases();
    const validation = validationCases();
    const all = [...dev, ...validation];
    expect(new Set(all.map((row) => row.input)).size).toBe(all.length);
    expect(new Set(all.map((row) => row.id)).size).toBe(all.length);
    expect(dev).toHaveLength(2752);
    expect(validation).toHaveLength(1497);
    for (const row of all.filter((row) => row.id.startsWith("extra/"))) {
      let last = 0;
      for (const { start, end } of row.gold) {
        expect(start >= last && end > start && end <= row.input.length).toBe(true);
        last = end;
      }
    }
    const turn = dev.find((row) => row.id === "dev/pl/0/turn/windows")!;
    expect(turn.input).toContain("\r\n");
    const names = turn.gold.map(({ start, end }) => turn.input.slice(start, end));
    expect(names).toHaveLength(2);
    expect(names[0]).toBe(names[1]);
    expect(dev.filter((row) => row.fragments)).toHaveLength(273);
    expect(digest(dev)).toBe(digest(developmentCases()));
  });

  it("distinguishes exposed identifiers, conjunctions and overreach", () => {
    const summary = report();
    score(summary, person, replace(person.input, 3, 6));
    expect(summary.counts).toMatchObject({
      whole: 0,
      identifying: 3,
      unsafeDocuments: 1,
      uncovered: 4,
    });
    score(summary, person, replace(person.input, 2, 10));
    expect(summary.counts.excess).toBe(1);
    const org = { ...person, input: "By Red and Blue", gold: [{ start: 3, end: 15, type: "org" }] };
    const first = replace(org.input, 3, 6, "One");
    const last = replace(first.output, 11, 15, "Two");
    last.replacements.unshift(...first.replacements);
    score(summary, org, last);
    expect(summary.issues.at(-1)?.kind).toBe("separator");
    expect(summary.counts.identifying).toBe(3);
  });

  it("charges a surviving repeat once and rejects new alarms on clean documents", () => {
    const repeated = {
      ...person,
      input: "By Jan Fox / Jan Fox",
      gold: [...person.gold, { start: 13, end: 20, type: "person" }],
    };
    const summary = report();
    score(summary, repeated, replace(repeated.input, 3, 10));
    expect(summary.counts).toMatchObject({ whole: 1, identifying: 6, uncovered: 7 });
    expect(summary.issues).toEqual([{ id: person.id, index: 1, kind: "whole" }]);
    const base = report();
    const next = report();
    const clean = { ...person, gold: [] };
    score(base, clean, { output: clean.input, replacements: [], leftovers: [] });
    score(next, clean, replace(clean.input, 3, 10));
    base.counts.identifying = 1;
    expect(compare(base, next).verdict).toBe("reject");
  });

  it("flags literal reappearance, syntax damage, invalid offsets, instability and blanket replacement", () => {
    const summary = report();
    score(summary, person, replace(person.input, 3, 10, "Jan Fox Jr"));
    expect(summary.counts.whole).toBe(1);
    score(
      summary,
      { ...person, input: '{"x":"hello"}', gold: [] },
      replace('{"x":"hello"}', 5, 12),
    );
    const broken = replace(person.input, 3, 10);
    broken.output = "xx";
    score(summary, person, broken);
    score(summary, person, broken, false);
    score(summary, person, replace(person.input, 0, 10));
    score(summary, { ...person, fragments: ["Jan"] }, replace(person.input, 7, 10));
    expect(summary.issues.map((x) => x.kind)).toEqual([
      "whole",
      "syntax",
      "fidelity",
      "unstable",
      "inexact",
      "excess",
      "blanket",
      "regression",
    ]);
  });

  it("replays raw spans without text, rejects corrupted caches and counts exceptions", async () => {
    const live = await evaluate([person], "nym-small", async () => [
      {
        ...person.gold[0]!,
        type: "person",
        score: 1,
        text: "Jan Fox",
        source: "semantic",
        detector: "person",
      },
    ]);
    expect(live.summary.counts.errors).toBe(0);
    expect(JSON.stringify(live.predictions)).not.toContain("Jan");
    const cached = replay(live.predictions, digest(live.predictions));
    expect((await evaluate([person], "nym-small", cached)).summary).toEqual(live.summary);
    expect(() => replay([null], digest(cached))).toThrow(/mismatch/);
    await expect(evaluate([person], "nym-small", [])).rejects.toThrow(/Incomplete/);
    const failed = await evaluate([person], "nym-small", async () => {
      throw new Error("failed");
    });
    expect(failed.summary.counts).toMatchObject({ errors: 1, whole: 1, occurrences: 1 });
    expect(failed.predictions).toEqual([null]);
    expect(failed.details()[0]).toMatchObject({ kind: "error", predictions: null });
    expect(JSON.stringify(failed.details())).not.toContain("Jan");
  });
});

const run = (): Run => ({
  identity: { protocol: "v1", inference: "raw", code: "one", head: "head" },
  development: report(),
  validation: report(),
  cache: "hash",
  elapsedMs: 1,
  peakKiB: 1,
});
const campaign = (): Campaign => ({
  model: "rules",
  budget: 1,
  entries: [
    {
      number: 0,
      parent: 0,
      status: "kept",
      mode: "full",
      time: "",
      hypothesis: "baseline",
      run: run(),
    },
  ],
});
describe("campaign decisions", () => {
  it("blocks a partial exposure even if another repair improves the totals", () => {
    const base = report(),
      next = report();
    const other = { ...person, id: "other" };
    score(base, person, replace(person.input, 3, 6));
    score(base, other, replace(person.input, 3, 10));
    score(next, person, replace(person.input, 3, 10));
    score(next, other, replace(person.input, 3, 9));
    expect(next.counts.identifying).toBeLessThan(base.counts.identifying);
    expect(compare(base, next)).toMatchObject({ verdict: "reject", regressions: 0, lostUnits: 1 });
    expect(JSON.stringify(next.risks)).not.toContain("other");
  });

  it("does not award protection to an invalid baseline", () => {
    const base = report(),
      next = report();
    score(base, person, replace(person.input, 3, 10), false);
    score(next, person, replace(person.input, 3, 9));
    expect(compare(base, next)).toMatchObject({ verdict: "better", lostUnits: 0 });
  });

  it("allows shrinking an existing gap and rejects moving it within one name", () => {
    const base = report(),
      better = report(),
      shifted = report();
    score(base, person, replace(person.input, 3, 7));
    score(better, person, replace(person.input, 3, 9));
    score(shifted, person, replace(person.input, 4, 10));
    expect(compare(base, better)).toMatchObject({ verdict: "better", lostUnits: 0 });
    expect(compare(base, shifted)).toMatchObject({ verdict: "reject", lostUnits: 1 });
  });

  it("blocks novel complete misses, even if the total falls", () => {
    const base = report(),
      next = report();
    for (const id of ["a", "b"])
      score(base, { ...person, id }, { output: person.input, replacements: [], leftovers: [] });
    score(next, { ...person, id: "a" }, replace(person.input, 3, 10));
    score(next, { ...person, id: "c" }, { output: person.input, replacements: [], leftovers: [] });
    expect(compare(base, next)).toMatchObject({ verdict: "reject", regressions: 1 });
  });

  it("requires full evaluation, a strict development gain and no validation loss", () => {
    const base = run(),
      next = run();
    expect(assess(base, next).eligible).toBe(false);
    base.development.counts.identifying = 2;
    next.development.counts.excess = 1;
    expect(assess(base, next).eligible).toBe(true);
    next.validation!.counts.falseAlarms++;
    expect(assess(base, next).eligible).toBe(false);
    delete next.validation;
    expect(assess(base, next).eligible).toBe(false);
    expect(() =>
      assess(base, { ...next, identity: { ...next.identity, protocol: "changed" } }),
    ).toThrow(/protocol/);
  });

  it("reserves budget before evaluation and allows rejecting interrupted trials", () => {
    const state = campaign();
    const entry = begin(state, "test");
    expect(() => begin(state, "second")).toThrow(/pending/);
    expect(() => decide(state, "keep", "reason", run().identity)).toThrow(/eligible/);
    decide(state, "reject", "interrupted", run().identity);
    expect(entry.status).toBe("rejected");
    expect(incumbent(state).number).toBe(0);
    expect(() => begin(state, "another")).toThrow(/budget/);
    state.closed = { time: "", seed: 1 };
    expect(() => begin(state, "another")).toThrow(/closed/);
  });

  it("cannot accept replay results or a different working tree", () => {
    const state = campaign();
    incumbent(state).run!.development.counts.identifying++;
    const entry = begin(state, "test");
    entry.status = "review";
    entry.run = run();
    entry.run.identity.code = "two";
    entry.mode = "replay";
    expect(() => decide(state, "keep", "ok", entry.run!.identity)).toThrow(/eligible/);
    entry.mode = "full";
    expect(() => decide(state, "keep", "ok", run().identity)).toThrow(/changed/);
    decide(state, "keep", "ok", entry.run.identity);
    expect(incumbent(state)).toBe(entry);
  });
});
