import { expect, it, vi } from "vite-plus/test";
import { corpus } from "../scripts/benchmark/corpus.ts";
import { debugCorpus } from "../scripts/benchmark/v1/debug.ts";
import { comparisonCases } from "../scripts/comparison/corpus.ts";
import type { Case } from "../scripts/climb/data.ts";
import { digest } from "../scripts/climb/score.ts";
import { development, validation } from "../scripts/race/corpus.ts";
import { finalCases } from "../scripts/race/final.ts";
import { type Pair, type Sources } from "../scripts/race/cache.ts";
import { evaluate } from "../scripts/race/evaluate.ts";
import {
  checkTime,
  decide,
  frontier,
  leader,
  leaders,
  pending,
  session,
  type Ledger,
} from "../scripts/race/ledger.ts";
import { grid, parameters } from "../scripts/race/pipeline.ts";
import { finish, prepare, replay, search, verify, type Store } from "../scripts/race/runner.ts";
import { storage } from "../scripts/race/storage.ts";
import { candidate as gliner } from "../scripts/race/tracks/gliner.ts";
import { candidate as cascade } from "../scripts/race/tracks/cascade.ts";

const values = (rows: Case[]) =>
  rows.flatMap((row) =>
    row.gold.map(({ start, end }) =>
      row.input.slice(start, end).normalize("NFC").toLowerCase().replace(/\s+/gu, " "),
    ),
  );

it("separates all splits and checks synthetic offsets without evaluating the final generator", () => {
  const dev = development(),
    validationRows = validation();
  const test = finalCases(42);
  expect([dev.length, validationRows.length, test.length]).toEqual([6496, 2505, 1536]);
  const all = [...dev, ...validationRows, ...test];
  expect(new Set(all.map((row) => row.id)).size).toBe(all.length);
  expect(new Set(all.map((row) => row.input)).size).toBe(all.length);
  expect(digest(test)).toBe(digest(finalCases(42)));
  expect(digest(test)).not.toBe(digest(finalCases(43)));
  const prior = new Set(
    values([
      ...dev,
      ...validationRows,
      ...corpus("test"),
      ...corpus("calibration"),
      ...debugCorpus(),
      ...comparisonCases(),
    ]),
  );
  expect(values(test).some((value) => prior.has(value))).toBe(false);
  for (const row of all.filter(
    (row) => row.id.startsWith("extra/1") || row.id.startsWith("independent/"),
  )) {
    expect(row.gold.length === 0).toBe(row.format.startsWith("clean"));
    expect(row.input).not.toMatch(/\{\w+\}/);
    let cursor = 0;
    for (const mark of row.gold) {
      expect(mark.start >= cursor && mark.start < mark.end && mark.end <= row.input.length).toBe(
        true,
      );
      cursor = mark.end;
    }
    if (row.input.startsWith("{")) for (const line of row.input.split("\n")) JSON.parse(line);
  }
});

const example = (id: string, sensitive = false): Case => ({
  id,
  format: "message",
  input: "Fenna Grove / " + id,
  gold: sensitive ? [{ start: 0, end: 11, type: "person" }] : [],
});
const data = { cases: [example("dev"), example("validation")], split: 1 };
const sources: Sources = {
  gliner: async (input) => [
    {
      text: input.slice(0, 11),
      start: 0,
      end: 11,
      score: 0.6,
      type: "person",
      detector: "person",
      source: "semantic",
    },
  ],
  nym: async () => [],
};

const setup = async (cases = data) => {
  let cache: Pair[] = [];
  let persisted: Ledger | undefined;
  const store: Store = {
    save: (ledger) => {
      persisted = structuredClone(ledger);
    },
    snapshot: (track) => track,
    candidate: storage("").candidate,
    guard: vi.fn(),
    cache: (rows) => {
      cache = JSON.parse(JSON.stringify(rows));
    },
    issues: vi.fn(),
    checks: vi.fn(),
  };
  const ledger = await prepare(store, cases, sources, {
    protocol: "protocol",
    revision: "revision",
  });
  ledger.sessions.push(session(90, 8, 3));
  const split = replay(ledger, cases, cache);
  return { store, ledger, cache, split, saved: () => persisted! };
};

const sweep = {
  track: "gliner" as const,
  hypothesis: "Raise threshold",
  points: grid(["floor=.7,.8,.9"], 3),
};

it("reserves search time independently of verification and rejects malformed grids", async () => {
  const { ledger } = await setup();
  const clock = session(90, 8, 150, 500);
  ledger.sessions = [clock];
  expect(checkTime(ledger, "search", clock.stopSearch - 1)).toBe(clock);
  expect(() => checkTime(ledger, "search", clock.stopSearch)).toThrow(/reserve/);
  expect(checkTime(ledger, "verify", clock.deadline - 1)).toBe(clock);
  expect(() => checkTime(ledger, "verify", clock.deadline)).toThrow(/active/);
  expect(() => session(8, 8, 100)).toThrow();
  expect(() => grid(["floor=1,2", "second=1,2"], 3)).toThrow(/budget/);
  expect(() => grid(["floor=.4,,.5"], 3)).toThrow();
  expect(() => grid(["floor=.4", "floor=.5"], 3)).toThrow();
  expect(grid(["a=0,0,1", "b=.5,.6"], 4)).toHaveLength(4);
  expect(() => parameters(gliner, { floor: 1.1 })).toThrow();
  expect(() => parameters(gliner, { extra: 1 })).toThrow();
});

it("resumes a sweep from disk, keeps separate leaders and verifies live before sealing", async () => {
  const { store, ledger, cache, split, saved } = await setup();
  expect(JSON.stringify(cache)).not.toContain("Fenna");
  expect(JSON.stringify(saved())).not.toContain("Fenna");
  expect(leader(ledger, "gliner").development!.counts.falseAlarms).toBe(1);
  const attempts = await search(store, ledger, split, sweep);
  expect(attempts.map((entry) => entry.status)).toEqual(["review", "review", "review"]);
  const resumed = saved();
  expect(resumed.sessions[0]!.used).toBe(3);
  await expect(verify(store, resumed, data, async () => sources)).rejects.toThrow(/pending/);
  decide(resumed, pending(resumed)[1]!, "select", "Fewer false alarms");
  expect(pending(resumed)).toHaveLength(0);
  expect(leaders(resumed).map((e) => e.id)).toEqual([5, 1, 2, 3]);
  await expect(search(store, resumed, split, sweep)).rejects.toThrow(/budget/);
  await expect(finish(store, resumed, async () => sources)).rejects.toThrow(/Verify/);
  await verify(store, resumed, data, async () => sources);
  expect(store.checks).toHaveBeenCalledOnce();
  expect(saved().verified).toBeDefined();
  const loadFinal = vi.fn(async () => {
    expect(saved().closed).toBeDefined();
    return () => [example("fresh")];
  });
  await finish(store, resumed, async () => sources, loadFinal);
  expect(Object.keys(saved().closed!.results!)).toHaveLength(4);
  expect(store.issues).toHaveBeenCalledTimes(7);
  await expect(finish(store, resumed, async () => sources, loadFinal)).rejects.toThrow(/closed/);
  expect(loadFinal).toHaveBeenCalledOnce();
});

it("blocks a validation regression, repeated settings, changed predictions and a corrupt cache", async () => {
  const cases = { cases: [example("dev"), example("validation", true)], split: 1 };
  const { store, ledger, cache, split } = await setup(cases);
  const point = { ...sweep, points: [{ floor: 0.7 }] };
  const [entry] = await search(store, ledger, split, point);
  expect(entry?.reason).toBe("Validation regression");
  expect(await search(store, ledger, split, point)).toEqual([]);
  expect(ledger.sessions[0]!.used).toBe(1);
  expect(() => replay(ledger, cases, cache.slice(1))).toThrow(/Incomplete/);
  expect(() => replay(ledger, { ...cases, cases: [...cases.cases].reverse() }, cache)).toThrow(
    /changed/,
  );
  cache[0]!.gliner.spans = [];
  expect(() => replay(ledger, cases, cache)).toThrow(/changed/);
  await expect(
    verify(store, ledger, cases, async () => ({ ...sources, gliner: async () => [] })),
  ).rejects.toThrow(/predictions/);
  expect(ledger.verified).toBeUndefined();
});

it("charges interrupted attempts and keeps an interrupted final closed", async () => {
  const { store, ledger, split, saved } = await setup();
  vi.mocked(store.guard).mockImplementationOnce(() => {
    throw new Error("Source changed");
  });
  await expect(search(store, ledger, split, sweep)).rejects.toThrow(/Source/);
  expect(saved().sessions[0]!.used).toBe(1);
  expect(saved().entries.at(-1)).toMatchObject({ status: "rejected", reason: "Interrupted" });
  await verify(store, ledger, data, async () => sources);
  await expect(
    finish(
      store,
      ledger,
      async () => sources,
      async () => {
        throw new Error("Stopped");
      },
    ),
  ).rejects.toThrow(/Stopped/);
  expect(saved().closed!.results).toBeUndefined();
  await expect(search(store, ledger, split, sweep)).rejects.toThrow(/closed/);
});

it("charges only requested models, fails on missing predictions and compares trade-offs", async () => {
  const { cache, ledger } = await setup();
  const row = cache[0]!;
  row.gliner.ms = 9;
  row.nym = { spans: null, ms: 17 };
  const scan = (trigger: number) =>
    evaluate([data.cases[0]!], [row], cascade.build({ trigger, nymFloor: 0.15 }), () => {});
  expect((await scan(0)).result).toMatchObject({
    calls: { gliner: 1, nym: 0 },
    inferenceMs: 9,
    counts: { errors: 0 },
  });
  expect((await scan(1)).result).toMatchObject({
    calls: { gliner: 1, nym: 1 },
    inferenceMs: 26,
    counts: { errors: 1 },
  });
  const entries = leaders(ledger).slice(0, 3);
  for (const [index, entry] of entries.entries()) {
    entry.development!.inferenceMs = [9, 14, 23][index]!;
    entry.development!.counts.falseAlarms = [1, 0, 1][index]!;
  }
  expect(frontier(entries).map((entry) => entry.id)).toEqual([0, 1]);
});
