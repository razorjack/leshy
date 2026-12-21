import { randomInt } from "node:crypto";
import type { Case } from "../climb/data.ts";
import { compare, digest, type Issue, type Counts } from "../climb/score.ts";
import { cacheKey, collect, fingerprint, type Pair, type Sources } from "./cache.ts";
import { evaluate } from "./evaluate.ts";
import {
  assess,
  checkTime,
  leader,
  leaders,
  reserveTrial,
  seal,
  settled,
  signature,
  type Entry,
  type Ledger,
} from "./ledger.ts";
import { parameters, tracks, type Candidate, type Parameters, type Track } from "./pipeline.ts";

export interface Store {
  save: (ledger: Ledger) => void;
  snapshot: (track: Track) => string;
  candidate: (track: Track) => Promise<Candidate>;
  guard: (ledger: Ledger, entries: Entry[]) => void;
  issues: (id: number, issues: Issue[]) => void;
  cache: (rows: Pair[]) => void;
  checks: (deadline: number) => void;
}
export interface Data {
  cases: Case[];
  split: number;
}

const partitions = ({ cases, split }: Data, rows: Pair[]) => ({
  dev: { cases: cases.slice(0, split), rows: rows.slice(0, split) },
  validation: { cases: cases.slice(split), rows: rows.slice(split) },
});
type Splits = ReturnType<typeof partitions>;

export const replay = (ledger: Ledger, data: Data, rows: Pair[]) => {
  if (cacheKey(ledger.protocol, data.cases, rows) !== ledger.cache)
    throw new Error("Cache or corpus changed");
  return partitions(data, rows);
};

const scoreEntry = async (store: Store, ledger: Ledger, data: Splits, entry: Entry) => {
  const baseline = entry.status === "baseline";
  const check = () => {
    if (!baseline) checkTime(ledger, "search");
  };
  const candidate = await store.candidate(entry.track);
  const build = () => candidate.build({ ...entry.settings });
  const dev = await evaluate(data.dev.cases, data.dev.rows, build(), check);
  entry.development = dev.result;
  store.issues(entry.id, dev.issues);
  const base = ledger.entries[entry.parent]!;
  if (baseline || compare(base.development!, dev.result).verdict === "better") {
    const validation = await evaluate(data.validation.cases, data.validation.rows, build(), check);
    entry.validation = validation.result;
  }
  store.guard(ledger, [entry]);
  if (baseline) return;
  check();
  const reason = assess(base, entry);
  entry.status = reason ? "rejected" : "review";
  entry.reason = reason;
  entry.eligible = !reason;
};

export const prepare = async (
  store: Store,
  data: Data,
  sources: Sources,
  version: { protocol: string; revision: string },
) => {
  return prepareRows(store, data, await collect(data.cases, sources, () => {}), version);
};

export const prepareRows = async (
  store: Store,
  data: Data,
  rows: Pair[],
  version: { protocol: string; revision: string },
  preparation?: Ledger["preparation"],
) => {
  if (rows.some((row) => !row.gliner.spans || !row.nym.spans))
    throw new Error("Baseline inference failed");
  const ledger: Ledger = {
    ...version,
    cache: cacheKey(version.protocol, data.cases, rows),
    predictions: fingerprint(rows),
    sessions: [],
    entries: [],
  };
  if (preparation) ledger.preparation = preparation;
  const splits = partitions(data, rows);
  for (const track of tracks) {
    const id = ledger.entries.length;
    const source = store.snapshot(track);
    const settings = parameters(await store.candidate(track), {});
    const entry: Entry = {
      id,
      parent: id,
      track,
      source,
      settings,
      started: Date.now(),
      hypothesis: "Baseline",
      status: "baseline",
    };
    ledger.entries.push(entry);
    await scoreEntry(store, ledger, splits, entry);
    if (entry.development!.counts.errors || entry.validation!.counts.errors)
      throw new Error("Baseline scan failed");
  }
  store.guard(ledger, leaders(ledger));
  store.cache(rows);
  store.save(ledger);
  return ledger;
};

interface Search {
  track: Track;
  hypothesis: string;
  points: Parameters[];
}
export const search = async (store: Store, ledger: Ledger, data: Splits, search: Search) => {
  settled(ledger);
  const current = checkTime(ledger, "search");
  const { track, hypothesis, points } = search;
  const best = leader(ledger, track);
  const source = store.snapshot(track);
  const candidate = await store.candidate(track);
  const options = points.map((point) => parameters(candidate, { ...best.settings, ...point }));
  if (options.length > current.budget - current.used) throw new Error("Insufficient trial budget");
  const attempts: Entry[] = [];
  for (const settings of options) {
    if (
      ledger.entries.some(
        (e) =>
          e.track === track &&
          e.source === source &&
          digest(e.settings) === digest(settings) &&
          e.development &&
          e.reason !== "Interrupted",
      )
    )
      continue;
    if (Date.now() >= current.stopSearch) break;
    const entry = reserveTrial(ledger, { track, source, hypothesis, settings });
    store.save(ledger);
    try {
      await scoreEntry(store, ledger, data, entry);
    } catch (error) {
      entry.status = "rejected";
      entry.reason = "Interrupted";
      store.save(ledger);
      throw error;
    }
    store.save(ledger);
    attempts.push(entry);
  }
  return attempts;
};

const reproduce = async (store: Store, entry: Entry, splits: Splits, check: () => void) => {
  const candidate = await store.candidate(entry.track);
  for (const [partition, expected] of [
    [splits.dev, entry.development!],
    [splits.validation, entry.validation!],
  ] as const) {
    const pipeline = candidate.build({ ...entry.settings });
    const actual = await evaluate(partition.cases, partition.rows, pipeline, check);
    if (signature(actual.result) !== signature(expected))
      throw new Error("Live result mismatch for " + entry.track);
  }
};

export const verify = async (
  store: Store,
  ledger: Ledger,
  data: Data,
  load: () => Promise<Sources>,
) => {
  settled(ledger);
  const { deadline } = checkTime(ledger, "verify");
  const check = () => {
    checkTime(ledger, "verify");
  };
  const selected = leaders(ledger);
  store.guard(ledger, selected);
  delete ledger.verified;
  store.save(ledger);
  store.checks(deadline);
  check();
  const rows = await collect(data.cases, await load(), check);
  if (fingerprint(rows) !== ledger.predictions) throw new Error("Live predictions changed");
  const splits = partitions(data, rows);
  for (const entry of selected) await reproduce(store, entry, splits, check);
  store.guard(ledger, selected);
  check();
  ledger.verified = Date.now();
  store.save(ledger);
};

const fresh = async () => (await import("./final.ts")).finalCases;

export const finish = async (
  store: Store,
  ledger: Ledger,
  load: () => Promise<Sources>,
  generate = fresh,
) => {
  settled(ledger);
  const selected = leaders(ledger);
  store.guard(ledger, selected);
  if (!ledger.verified) throw new Error("Verify all leaders before final evaluation");
  const sources = await load();
  const seed = randomInt(10000000, 1000000000);
  seal(ledger, seed);
  store.save(ledger);
  const cases = (await generate())(seed);
  const rows = await collect(cases, sources, () => {});
  const results: Partial<Record<Track, Counts>> = {};
  for (const entry of selected) {
    const pipeline = (await store.candidate(entry.track)).build({ ...entry.settings });
    const { result } = await evaluate(cases, rows, pipeline, () => {});
    results[entry.track] = result.counts;
  }
  store.guard(ledger, selected);
  ledger.closed!.results = results;
  store.save(ledger);
};
